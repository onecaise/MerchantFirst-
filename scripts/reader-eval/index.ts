/**
 * Statement reader accuracy eval.
 *
 *   npm run reader:eval
 *
 * Reads fixtures/statements/*.pdf (gitignored), sends each to the Claude API through packages/reader, and compares
 * the engine's breakdown with fixtures/statements/<name>.expected.json: total volume, total fees and each fee bucket,
 * within $1. Also prints the confidence score and whether the statement would go to needs_review.
 *
 * Privacy (CLAUDE.md rule 7): this prints figures and pass/fail only. It never prints fee names, processor names,
 * merchant details or any other statement text, and it sends the PDF nowhere but the extraction call.
 */
import Anthropic from '@anthropic-ai/sdk';
import { buildBreakdown, type Bucket, type FeeDictionaryEntry } from '@savings/engine';
import {
  compareToExpected,
  EVAL_TOLERANCE_CENTS,
  ExpectedResultSchema,
  extractStatement,
  NEEDS_REVIEW_THRESHOLD,
  READER_MODEL,
  scoreExtraction,
  toStatementData,
  type ExpectedResult,
} from '@savings/reader';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const STATEMENTS_DIR = join(ROOT, 'fixtures', 'statements');
const ENV_FILE = join(ROOT, '.env');
const SEED_FILE = join(ROOT, 'supabase', 'seed.sql');
/** The API's per-request limit is 32 MB; base64 adds a third. */
const MAX_PDF_BYTES = 24 * 1024 * 1024;

function money(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  return `${sign}$${(Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function stop(lines: string[]): never {
  console.log(lines.join('\n'));
  process.exit(0);
}

/** The fee dictionary from supabase/seed.sql, so buckets match what the Edge Function will use. */
function loadDictionary(): FeeDictionaryEntry[] {
  if (!existsSync(SEED_FILE)) return [];
  const sql = readFileSync(SEED_FILE, 'utf8');
  const start = sql.indexOf('insert into fee_dictionary');
  if (start < 0) return [];
  const end = sql.indexOf(';', sql.indexOf('values', start));
  const block = sql.slice(start, end < 0 ? undefined : end);
  const row = /\(\s*'((?:[^']|'')*)'\s*,\s*'((?:[^']|'')*)'\s*,\s*'((?:[^']|'')*)'/g;
  const entries: FeeDictionaryEntry[] = [];
  for (const m of block.matchAll(row)) {
    entries.push({ alias: m[1].replaceAll("''", "'"), feeType: m[2], bucket: m[3] as Bucket });
  }
  return entries;
}

function loadExpected(pdfPath: string): ExpectedResult | 'missing' | 'invalid' {
  const file = pdfPath.replace(/\.pdf$/i, '.expected.json');
  if (!existsSync(file)) return 'missing';
  try {
    const parsed = ExpectedResultSchema.safeParse(JSON.parse(readFileSync(file, 'utf8')));
    return parsed.success ? parsed.data : 'invalid';
  } catch {
    return 'invalid';
  }
}

function describeApiError(error: unknown): string {
  // Status and class only: an API error body is never printed.
  if (error instanceof Anthropic.AuthenticationError) return 'the API key was rejected (401). Check ANTHROPIC_API_KEY in .env.';
  if (error instanceof Anthropic.PermissionDeniedError) return 'the API key cannot use this model (403).';
  if (error instanceof Anthropic.RateLimitError) return 'rate limited (429). Wait a minute and run again.';
  if (error instanceof Anthropic.BadRequestError) return 'the request was rejected (400). The PDF may be too large, encrypted or damaged.';
  if (error instanceof Anthropic.APIError) return `API error ${error.status ?? ''}.`.trim();
  if (error instanceof Anthropic.APIConnectionError) return 'could not reach the Claude API.';
  return 'unexpected error.';
}

async function main() {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

  if (!process.env.ANTHROPIC_API_KEY) {
    stop([
      'Reader eval: no Claude API key.',
      '',
      'Add one to a .env file at the repo root (it is gitignored):',
      '  ANTHROPIC_API_KEY=sk-ant-...',
      '',
      'Then run: npm run reader:eval. See docs/reader.md.',
    ]);
  }

  const pdfs = existsSync(STATEMENTS_DIR)
    ? readdirSync(STATEMENTS_DIR)
        .filter((f) => f.toLowerCase().endsWith('.pdf'))
        .sort()
        .map((f) => join(STATEMENTS_DIR, f))
    : [];
  if (pdfs.length === 0) {
    stop([
      'Reader eval: no test statements.',
      '',
      'Put redacted statement PDFs in fixtures/statements/ (gitignored, never committed),',
      'each with a matching <name>.expected.json. See docs/reader.md.',
    ]);
  }

  const dictionary = loadDictionary();
  const client = new Anthropic();
  console.log(
    `Reader eval: ${pdfs.length} statement${pdfs.length === 1 ? '' : 's'}, model ${READER_MODEL}, ` +
      `tolerance ${money(EVAL_TOLERANCE_CENTS)}, review below ${NEEDS_REVIEW_THRESHOLD}, ${dictionary.length} dictionary aliases.\n`,
  );

  let statementsPassed = 0;
  let statementsScored = 0;
  let figuresPassed = 0;
  let figuresTotal = 0;
  let reviewCount = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  let failures = 0;

  for (const pdf of pdfs) {
    const name = basename(pdf, '.pdf');
    console.log(`── ${name}`);

    if (statSync(pdf).size > MAX_PDF_BYTES) {
      console.log('   SKIP  PDF is over 24 MB; split it or lower the scan resolution.\n');
      failures++;
      continue;
    }
    const expected = loadExpected(pdf);
    if (expected === 'invalid') {
      console.log(`   SKIP  ${name}.expected.json does not match the expected format (see docs/reader.md).\n`);
      failures++;
      continue;
    }

    let result;
    try {
      result = await extractStatement(client, [{ mediaType: 'application/pdf', base64: readFileSync(pdf).toString('base64') }]);
    } catch (error) {
      console.log(`   FAIL  ${describeApiError(error)}\n`);
      failures++;
      if (error instanceof Anthropic.AuthenticationError) break;
      continue;
    }
    if (!result.ok) {
      const why = { refused: 'Claude declined to read it', truncated: 'the response hit the token limit', unparseable: 'the response did not match the schema' };
      console.log(`   FAIL  ${why[result.error]}.\n`);
      failures++;
      continue;
    }

    inputTokens += result.inputTokens;
    outputTokens += result.outputTokens;
    const { extraction } = result;
    const confidence = scoreExtraction(extraction);
    if (confidence.needsReview) reviewCount++;
    const breakdown = buildBreakdown(toStatementData(extraction, dictionary));

    console.log(
      `   confidence ${confidence.score.toFixed(2)}  needs_review ${confidence.needsReview ? 'yes' : 'no'}  ` +
        `pages ${extraction.pagesRead}  line items ${extraction.lineItems.length}  ` +
        `estimates ${extraction.lineItems.filter((i) => i.isEstimate).length}  pricing ${extraction.pricingModel}`,
    );
    for (const reason of confidence.reasons) console.log(`     · ${reason}`);
    if (breakdown.buckets.unknown !== 0) console.log(`     · ${money(breakdown.buckets.unknown)} of fees did not match any fee bucket.`);

    if (expected === 'missing') {
      console.log(`   (no ${name}.expected.json: confidence only)\n`);
      continue;
    }

    statementsScored++;
    const rows = compareToExpected(breakdown, expected);
    const width = Math.max(...rows.map((r) => r.field.length));
    for (const r of rows) {
      const diff = r.actualCents - r.expectedCents;
      console.log(
        `   ${r.pass ? 'PASS' : 'FAIL'}  ${r.field.padEnd(width)}  expected ${money(r.expectedCents).padStart(13)}  ` +
          `got ${money(r.actualCents).padStart(13)}${diff === 0 ? '' : `  (${diff > 0 ? '+' : ''}${money(diff)})`}`,
      );
    }
    if (expected.pricingModel && expected.pricingModel !== extraction.pricingModel) {
      console.log(`   NOTE  pricing model expected ${expected.pricingModel}, got ${extraction.pricingModel}`);
    }
    const passed = rows.filter((r) => r.pass).length;
    figuresPassed += passed;
    figuresTotal += rows.length;
    if (passed === rows.length) statementsPassed++;
    else failures++;
    console.log('');
  }

  console.log('── Summary');
  console.log(`   ${'statements fully correct'.padEnd(26)}${statementsPassed} of ${statementsScored} with expected results`);
  console.log(`   ${`figures within ${money(EVAL_TOLERANCE_CENTS)}`.padEnd(26)}${figuresPassed} of ${figuresTotal}`);
  console.log(`   ${'sent to needs_review'.padEnd(26)}${reviewCount} of ${pdfs.length}`);
  console.log(`   ${'tokens'.padEnd(26)}${inputTokens.toLocaleString('en-US')} in, ${outputTokens.toLocaleString('en-US')} out`);
  process.exitCode = failures > 0 ? 1 : 0;
}

main().catch((error: unknown) => {
  console.log(`Reader eval stopped: ${describeApiError(error)}`);
  process.exitCode = 1;
});
