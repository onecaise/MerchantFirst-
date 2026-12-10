import { extractText, getDocumentProxy } from 'unpdf';
import { detectKind, PRECHECK_LIMITS, PRECHECK_MESSAGES, type FileKind, type PrecheckCode } from './rules';

// The limits and messages live in rules.ts so the app can use them without the PDF parser.
export { detectKind, PRECHECK_LIMITS, PRECHECK_MESSAGES, type FileKind, type PrecheckCode } from './rules';

/**
 * Free checks on an upload, run before any paid AI call. No network, no storage: bytes in, verdict out.
 *
 * Order (cheapest first): something uploaded → total size → file types (by their bytes, not their names) →
 * page count → statement keywords in the PDF text. Photos and scanned PDFs have no text to check; they go to
 * the gatekeeper instead.
 */

/** Words found on card processing statements. Two different ones must appear in a PDF's text. */
export const STATEMENT_KEYWORDS: ReadonlyArray<{ word: string; pattern: RegExp }> = [
  { word: 'interchange', pattern: /\binterchange\b/i },
  { word: 'discount', pattern: /\bdiscount\b/i },
  { word: 'batch', pattern: /\bbatch(es)?\b/i },
  { word: 'assessment', pattern: /\bassessments?\b/i },
  { word: 'merchant', pattern: /\bmerchants?\b/i },
  { word: 'Visa', pattern: /\bvisa\b/i },
  { word: 'Mastercard', pattern: /\bmaster\s?card\b/i },
  { word: 'Amex', pattern: /\b(amex|american express)\b/i },
  { word: 'Discover', pattern: /\bdiscover\b/i },
  { word: 'settlement', pattern: /\bsettlements?\b/i },
  { word: 'chargeback', pattern: /\bcharge\s?backs?\b/i },
];

export interface CheckedFile {
  kind: FileKind;
  pages: number;
  /** SHA-256 of the file, hex. */
  hash: string;
}

export type PrecheckResult =
  | {
      ok: true;
      reason: null;
      /** SHA-256 identifying the whole upload: the file's hash, or a hash of the files' hashes in order. */
      hash: string;
      files: CheckedFile[];
      pages: number;
      /** 'passed' when the PDF text had the keywords; 'skipped' for photos and scans (the gatekeeper decides). */
      keywordCheck: 'passed' | 'skipped';
      /** How many different statement keywords were found. A count, so it can be logged. */
      keywordsFound: number;
    }
  | { ok: false; code: PrecheckCode; reason: string; hash: string | null };

const encoder = new TextEncoder();

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function countStatementKeywords(text: string): number {
  return STATEMENT_KEYWORDS.filter((k) => k.pattern.test(text)).length;
}

class PdfTimeout extends Error {}

async function readPdf(bytes: Uint8Array): Promise<{ pages: number; text: string } | PrecheckCode> {
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const work = (async () => {
      // PDF.js takes ownership of the buffer it is given, so it gets a copy.
      pdf = await getDocumentProxy(new Uint8Array(bytes));
      // Check the page count before reading any text, so a 500-page file costs almost nothing.
      if (pdf.numPages > PRECHECK_LIMITS.maxPages) return { pages: pdf.numPages, text: '' };
      const { text } = await extractText(pdf, { mergePages: true });
      return { pages: pdf.numPages, text };
    })();
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new PdfTimeout()), PRECHECK_LIMITS.parseTimeoutMs);
    });
    return await Promise.race([work, timeout]);
  } catch (error) {
    if (error instanceof Error && error.name === 'PasswordException') return 'password_protected';
    return 'unreadable_pdf';
  } finally {
    clearTimeout(timer);
    await pdf?.loadingTask.destroy().catch(() => undefined);
  }
}

function fail(code: PrecheckCode, hash: string | null): PrecheckResult {
  return { ok: false, code, reason: PRECHECK_MESSAGES[code], hash };
}

/** Run every free check on one upload (a PDF, or one photo per page). */
export async function precheckStatement(uploads: Uint8Array[]): Promise<PrecheckResult> {
  if (uploads.length === 0 || uploads.every((u) => u.length === 0)) return fail('no_files', null);

  const hashes = await Promise.all(uploads.map(sha256Hex));
  const hash = hashes.length === 1 ? hashes[0] : await sha256Hex(encoder.encode(hashes.join(':')));

  const totalBytes = uploads.reduce((sum, u) => sum + u.length, 0);
  if (totalBytes > PRECHECK_LIMITS.maxBytes) return fail('too_large', hash);

  const kinds = uploads.map(detectKind);
  if (kinds.some((k) => k === null)) return fail('unsupported_type', hash);
  // A photo is one page; check the count before opening any PDF.
  if (uploads.length > PRECHECK_LIMITS.maxPages) return fail('too_many_pages', hash);

  const files: CheckedFile[] = [];
  let pdfText = '';
  for (let i = 0; i < uploads.length; i++) {
    const kind = kinds[i] as FileKind;
    if (kind !== 'pdf') {
      files.push({ kind, pages: 1, hash: hashes[i] });
      continue;
    }
    const read = await readPdf(uploads[i]);
    if (typeof read === 'string') return fail(read, hash);
    files.push({ kind, pages: read.pages, hash: hashes[i] });
    pdfText += `${read.text}\n`;
  }

  const pages = files.reduce((sum, f) => sum + f.pages, 0);
  if (pages > PRECHECK_LIMITS.maxPages) return fail('too_many_pages', hash);

  const textChars = pdfText.replace(/\s/g, '').length;
  const keywordsFound = countStatementKeywords(pdfText);
  if (textChars >= PRECHECK_LIMITS.minTextChars) {
    if (keywordsFound < PRECHECK_LIMITS.minKeywords) return fail('not_a_statement', hash);
    return { ok: true, reason: null, hash, files, pages, keywordCheck: 'passed', keywordsFound };
  }
  return { ok: true, reason: null, hash, files, pages, keywordCheck: 'skipped', keywordsFound };
}
