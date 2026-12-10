// read-statement: reads one uploaded statement with Claude and stores what it found.
//
// SKELETON. Not deployed, not run yet. It needs a Supabase project (see every TODO(supabase) below).
//
// Flow, for one `documents` row in status 'queued':
//   1. mark it 'extracting'
//   2. download its files from the private Storage bucket `statements`
//   3. read them with packages/reader (the same code the eval measures)
//   4. classify fees with the engine and the admin-managed fee_dictionary
//   5. write statement_summaries + line_items
//   6. score confidence: below 0.85 → 'needs_review' (hidden from the merchant until an admin approves), else 'ready'
//
// TODO(supabase): first `supabase functions serve read-statement` will show whether the bundler picks up
// packages/reader and packages/engine through deno.json (they sit outside supabase/functions and use extensionless
// imports, hence "sloppy-imports"). If it doesn't, add a build step that copies or bundles them in. Not yet checked:
// Deno and the Supabase CLI aren't installed on this machine.
//
// Privacy (CLAUDE.md rule 7): statement files and line items go to the Claude API extraction call and to our own
// tables, nowhere else. Nothing here logs statement contents, fee names or figures: logs carry the document id,
// status and an error code only.

import Anthropic from '@anthropic-ai/sdk';
import { buildBreakdown, type FeeDictionaryEntry } from '@savings/engine';
import { extractStatement, scoreExtraction, toStatementData, type StatementFile, type StatementMediaType } from '@savings/reader';
import { encodeBase64 } from '@std/encoding/base64';
import { createClient } from '@supabase/supabase-js';

const BUCKET = 'statements';

const MEDIA_TYPES: Record<string, StatementMediaType> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function mediaTypeFor(path: string): StatementMediaType | null {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  return MEDIA_TYPES[ext] ?? null;
}

/** First and last day of a YYYY-MM month, or nulls when the statement printed no period. */
function periodFor(month: string | null): { period_start: string | null; period_end: string | null } {
  const m = month?.match(/^(\d{4})-(\d{2})$/);
  if (!m) return { period_start: null, period_end: null };
  const year = Number(m[1]);
  const monthIndex = Number(m[2]) - 1;
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return { period_start: `${m[1]}-${m[2]}-01`, period_end: `${m[1]}-${m[2]}-${String(lastDay).padStart(2, '0')}` };
}

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  // TODO(supabase): decide how jobs arrive (a Database Webhook on documents.status = 'queued', or a pg_net call from a
  // queue worker) and authenticate the caller: verify a shared secret header or the service-role JWT. The merchant's
  // app must never call this directly (statement reading runs from a queued job, not from the app).

  let documentId: string;
  try {
    const body = await req.json();
    documentId = String(body.document_id ?? body.record?.id ?? '');
  } catch {
    return json(400, { error: 'bad_request' });
  }
  if (!documentId) return json(400, { error: 'missing_document_id' });

  // TODO(supabase): set these as function secrets (`supabase secrets set ANTHROPIC_API_KEY=...`).
  // SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform. The service role bypasses RLS, so this
  // function must only ever touch the one document it was given.
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const anthropic = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY')! });

  const fail = async (code: string) => {
    await supabase.from('documents').update({ status: 'failed', error: code, updated_at: new Date().toISOString() }).eq('id', documentId);
    console.log(JSON.stringify({ fn: 'read-statement', document_id: documentId, status: 'failed', error: code }));
    return json(200, { document_id: documentId, status: 'failed', error: code });
  };

  // 1. Claim the job. Only a 'queued' statement moves to 'extracting', so a retried webhook can't read it twice.
  const { data: doc, error: claimError } = await supabase
    .from('documents')
    .update({ status: 'extracting', error: null, updated_at: new Date().toISOString() })
    .eq('id', documentId)
    .eq('status', 'queued')
    .eq('kind', 'statement')
    .select('id, storage_paths')
    .maybeSingle();
  if (claimError) return json(500, { error: 'claim_failed' });
  if (!doc) return json(409, { error: 'not_queued' });

  // 2. Download every page or photo.
  const files: StatementFile[] = [];
  for (const path of doc.storage_paths as string[]) {
    const mediaType = mediaTypeFor(path);
    if (!mediaType) return fail('unsupported_file_type');
    const { data: blob, error } = await supabase.storage.from(BUCKET).download(path);
    if (error || !blob) return fail('download_failed');
    files.push({ mediaType, base64: encodeBase64(new Uint8Array(await blob.arrayBuffer())) });
  }
  // TODO(supabase): enforce the 32 MB request limit at upload time, and split very long statements if we see them.

  // 3. Read the statement.
  let result;
  try {
    result = await extractStatement(anthropic, files);
  } catch (error) {
    // Typed API errors: status only, never the error body.
    if (error instanceof Anthropic.RateLimitError) return fail('claude_rate_limited'); // TODO(supabase): requeue with backoff instead
    if (error instanceof Anthropic.APIError) return fail(`claude_api_${error.status ?? 'error'}`);
    return fail('claude_unreachable');
  }
  if (!result.ok) return fail(`extraction_${result.error}`);
  const { extraction } = result;

  // 4. Classify with the admin-managed dictionary (engine code, rule 2).
  const { data: dictRows, error: dictError } = await supabase.from('fee_dictionary').select('alias, fee_type, bucket');
  if (dictError) return fail('dictionary_unavailable');
  const dictionary: FeeDictionaryEntry[] = (dictRows ?? []).map((r) => ({ alias: r.alias, feeType: r.fee_type, bucket: r.bucket }));
  const statement = toStatementData(extraction, dictionary);
  const breakdown = buildBreakdown(statement);
  const confidence = scoreExtraction(extraction);

  // 5. Store what was read.
  // TODO(supabase): do the three writes below in one transaction (a SECURITY DEFINER RPC such as
  // store_statement_reading(document_id, summary jsonb, items jsonb)) so a failure can't leave half a reading.
  // Rule 10: that RPC ships as a new migration.
  const interchangeIsEstimate =
    extraction.pricingModel === 'tiered' ||
    extraction.pricingModel === 'flat_rate' ||
    statement.lineItems.some((i) => i.bucket === 'interchange' && i.isEstimate);

  const { error: summaryError } = await supabase.from('statement_summaries').upsert({
    document_id: documentId,
    pricing_model: extraction.pricingModel,
    total_volume_cents: extraction.totalVolumeCents,
    transaction_count: extraction.transactionCount,
    total_fees_cents: breakdown.totalFeesCents,
    interchange_is_estimate: interchangeIsEstimate,
    // TODO: card_mix ({visa, mastercard, amex, discover} shares) once the extraction schema reads it.
  });
  if (summaryError) return fail('summary_write_failed');

  await supabase.from('line_items').delete().eq('document_id', documentId);
  const { error: itemsError } = await supabase.from('line_items').insert(
    extraction.lineItems.map((item, n) => ({
      document_id: documentId,
      raw_name: item.rawName,
      amount_cents: item.amountCents,
      fee_type: statement.lineItems[n].feeType ?? null,
      bucket: statement.lineItems[n].bucket ?? 'unknown',
      is_estimate: item.isEstimate,
      item_count: item.count,
      rate_bps: item.rateBps,
      page: item.page,
    })),
  );
  if (itemsError) return fail('line_items_write_failed');

  // 6. Gate on confidence (rule 9).
  const status = confidence.needsReview ? 'needs_review' : 'ready';
  // TODO(supabase): store confidence.reasons for the admin review queue (needs a column or table: new migration).
  const { error: docError } = await supabase
    .from('documents')
    .update({
      status,
      confidence: confidence.score,
      processor_name: extraction.processorName,
      ...periodFor(extraction.statementMonth),
      error: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', documentId);
  if (docError) return fail('document_update_failed');

  // TODO(supabase): when status is 'ready', kick off the analysis (analyses / savings_options) job.
  console.log(JSON.stringify({ fn: 'read-statement', document_id: documentId, status, confidence: confidence.score }));
  return json(200, { document_id: documentId, status, confidence: confidence.score });
});
