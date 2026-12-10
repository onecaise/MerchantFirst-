// read-statement: checks, then reads, one uploaded statement and stores what it found.
//
// SKELETON. Not deployed, not run yet. It needs a Supabase project (see every TODO(supabase) below).
//
// The app calls this with the signed-in user's token and a document_id after uploading the files to Storage.
// Every free check runs before any paid AI call:
//
//   1. auth        signed-in, non-anonymous user who owns the document
//   2. limits      can_read_statement(): rejection block, 5/day, 10/month (15 with Monitor), global daily budget.
//                  If allowed it reserves the read (a statement_reads row, status 'reserved', under a per-user lock)
//                  and returns its id; every later step updates that one row.
//   3. precheck    file types, 10 MB, 12 pages, statement keywords in PDF text, SHA-256 (an identical file already
//                  read is reused, not read again)
//   4. gatekeeper  page 1 only, to the cheap model: is this a card processing statement? Only "yes" continues.
//   5. full read   every page, to the reader model; classify fees; write statement_summaries + line_items;
//                  confidence below 0.85 → needs_review (hidden until an admin approves, rule 9)
//   6. record      the reserved row gets its final status and estimated cost
//
// TODO(supabase): first `supabase functions serve read-statement` will show whether the bundler picks up
// packages/reader and packages/engine through deno.json (they sit outside supabase/functions and use extensionless
// imports, hence "sloppy-imports"). If it doesn't, add a build step that copies or bundles them in. Not yet checked:
// Deno and the Supabase CLI aren't installed on this machine.
//
// TODO(tomorrow): move step 5 to a queue worker (docs/reader.md, "Running in production"). This function will
// reserve, precheck, gatekeep and enqueue; the worker does the full read and finishes the reservation.
//
// Privacy (CLAUDE.md rule 7): statement files and line items go to the Claude API calls and to our own tables,
// nowhere else. Logs carry the document id, status, error codes and cost only. statement_reads keeps a file's
// hash, never its contents.

import Anthropic from '@anthropic-ai/sdk';
import { buildBreakdown, type FeeDictionaryEntry } from '@savings/engine';
import {
  extractStatement,
  LIMIT_MESSAGES,
  PRECHECK_LIMITS,
  PRECHECK_MESSAGES,
  precheckStatement,
  readerConfigFromEnv,
  runGatekeeper,
  scoreExtraction,
  toCostCents,
  toStatementData,
  toStatementFile,
  type LimitCode,
  type StatementFile,
} from '@savings/reader';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const BUCKET = 'statements';

type ReadStatus = 'rejected_precheck' | 'rejected_gatekeeper' | 'read' | 'needs_review' | 'failed';

const MESSAGES = {
  signIn: 'Sign in to add a statement.',
  tryAgain: "Something went wrong reading your statement. Please try again.",
  notFound: "We couldn't find that upload. Please add your statement again.",
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function log(fields: Record<string, unknown>) {
  console.log(JSON.stringify({ fn: 'read-statement', ...fields }));
}

/** First and last day of a YYYY-MM month, or nulls when the statement printed no period. */
function periodFor(month: string | null): { period_start: string | null; period_end: string | null } {
  const m = month?.match(/^(\d{4})-(\d{2})$/);
  if (!m) return { period_start: null, period_end: null };
  const lastDay = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
  return { period_start: `${m[1]}-${m[2]}-01`, period_end: `${m[1]}-${m[2]}-${String(lastDay).padStart(2, '0')}` };
}

/** Copy an earlier reading of the identical file onto a new document. False if the earlier one is gone. */
async function copyReading(db: SupabaseClient, fromId: string, toId: string): Promise<'ready' | 'needs_review' | null> {
  const { data: from } = await db
    .from('documents')
    .select('status, confidence, processor_name, period_start, period_end')
    .eq('id', fromId)
    .maybeSingle();
  if (!from || (from.status !== 'ready' && from.status !== 'needs_review')) return null;
  const { data: summary } = await db.from('statement_summaries').select('*').eq('document_id', fromId).maybeSingle();
  const { data: items } = await db.from('line_items').select('*').eq('document_id', fromId);
  if (!summary || !items) return null;

  // TODO(supabase): one transaction (an RPC), as for a fresh read below.
  const { effective_rate_bps: _generated, ...summaryRow } = summary;
  await db.from('statement_summaries').upsert({ ...summaryRow, document_id: toId });
  await db.from('line_items').delete().eq('document_id', toId);
  await db.from('line_items').insert(items.map(({ id: _id, ...item }) => ({ ...item, document_id: toId })));
  await db
    .from('documents')
    .update({
      status: from.status,
      confidence: from.confidence,
      processor_name: from.processor_name,
      period_start: from.period_start,
      period_end: from.period_end,
      error: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', toId);
  return from.status;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  // SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform. The service role bypasses RLS, so
  // every query below is pinned to the signed-in user and their one document.
  // TODO(supabase): `supabase secrets set ANTHROPIC_API_KEY=...` (and optionally READER_MODEL / GATEKEEPER_MODEL).
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  const config = readerConfigFromEnv((name) => Deno.env.get(name));

  // ── 1. Auth ───────────────────────────────────────────────────────────────────────────────────────────────────
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'sign_in_required', message: MESSAGES.signIn });
  const { data: auth, error: authError } = await db.auth.getUser(token);
  const user = auth?.user;
  if (authError || !user) return json(401, { error: 'sign_in_required', message: MESSAGES.signIn });
  // Anonymous sign-ins are free to create in bulk, so they would bypass per-user limits.
  if (user.is_anonymous) return json(403, { error: 'sign_in_required', message: MESSAGES.signIn });

  // TODO(before launch): require Apple App Attest (and Play Integrity on Android) so only our genuine app can call
  // this. The app gets an attestation/assertion per request; verify it here (or in a small attest-verify function)
  // before any other work, and reject requests without one. Until then a script with a real account can call this
  // directly, held back only by the limits below.

  let documentId: string;
  try {
    documentId = String((await req.json()).document_id ?? '');
  } catch {
    return json(400, { error: 'bad_request' });
  }
  if (!documentId) return json(400, { error: 'missing_document_id' });

  const { data: doc } = await db
    .from('documents')
    .select('id, owner_id, kind, status, storage_paths')
    .eq('id', documentId)
    .eq('owner_id', user.id)
    .eq('kind', 'statement')
    .maybeSingle();
  if (!doc) return json(404, { error: 'not_found', message: MESSAGES.notFound });
  if (doc.status !== 'uploaded' && doc.status !== 'queued') return json(409, { error: 'already_processed', status: doc.status });

  const paths = (doc.storage_paths ?? []) as string[];
  // Cheap guards before downloading anything: a sane number of files, all in this user's own folder.
  if (paths.length === 0) return json(422, { error: 'no_files', message: PRECHECK_MESSAGES.no_files });
  if (paths.length > PRECHECK_LIMITS.maxPages) return json(422, { error: 'too_many_pages', message: PRECHECK_MESSAGES.too_many_pages });
  if (paths.some((p) => !p.startsWith(`${user.id}/`))) return json(403, { error: 'forbidden' });

  // ── 2. Limits ─────────────────────────────────────────────────────────────────────────────────────────────────
  const { data: allowance, error: limitError } = await db.rpc('can_read_statement', { u: user.id, doc: documentId }).single<{
    allowed: boolean;
    code: LimitCode;
    retry_at: string | null;
    read_id: string | null;
  }>();
  if (limitError || !allowance) return json(503, { error: 'limits_unavailable', message: LIMIT_MESSAGES.busy });
  if (!allowance.allowed || !allowance.read_id) {
    log({ document_id: documentId, status: 'limited', code: allowance.code });
    const code = allowance.code as Exclude<LimitCode, 'ok'>;
    return json(429, { error: code, message: LIMIT_MESSAGES[code], retry_at: allowance.retry_at });
  }
  // The read is reserved: it holds a place in this user's limits until we finish it below. If this function dies,
  // the reservation is abandoned after 15 minutes (released for the user, its recorded cost kept for the budget).
  const readId = allowance.read_id;

  // From here every outcome finishes the reservation (step 6) with the cost so far.
  let costMicro = 0;
  let fileHash: string | null = null;
  const record = async (status: ReadStatus, reused = false) => {
    const estimated_cost_cents = toCostCents(costMicro);
    await db.from('statement_reads').update({ status, file_hash: fileHash, estimated_cost_cents, reused }).eq('id', readId);
    log({ document_id: documentId, status, reused, estimated_cost_cents });
  };
  /** Write the cost so far onto the reservation, so it counts toward the budget even if this function dies. */
  const saveProgress = () =>
    db.from('statement_reads').update({ file_hash: fileHash, estimated_cost_cents: toCostCents(costMicro) }).eq('id', readId);

  // Claim the document so a double tap can't read it twice.
  const { data: claimed } = await db
    .from('documents')
    .update({ status: 'extracting', error: null, updated_at: new Date().toISOString() })
    .eq('id', documentId)
    .in('status', ['uploaded', 'queued'])
    .select('id')
    .maybeSingle();
  if (!claimed) {
    // A double tap: the other request is reading it. Release this reservation (nothing was spent).
    await record('failed');
    return json(409, { error: 'already_processed' });
  }
  const finish = async (httpStatus: number, docStatus: 'failed' | 'ready' | 'needs_review', body: Record<string, unknown>, error: string | null = null) => {
    await db.from('documents').update({ status: docStatus, error, updated_at: new Date().toISOString() }).eq('id', documentId);
    return json(httpStatus, { document_id: documentId, status: docStatus, ...body });
  };

  // ── 3. Precheck (free) ────────────────────────────────────────────────────────────────────────────────────────
  const uploads: Uint8Array[] = [];
  for (const path of paths) {
    const { data: blob, error } = await db.storage.from(BUCKET).download(path);
    if (error || !blob) {
      await record('failed');
      return finish(502, 'failed', { error: 'download_failed', message: MESSAGES.tryAgain }, 'download_failed');
    }
    uploads.push(new Uint8Array(await blob.arrayBuffer()));
  }

  const pre = await precheckStatement(uploads);
  fileHash = pre.hash;
  if (!pre.ok) {
    await record('rejected_precheck');
    return finish(422, 'failed', { error: pre.code, message: pre.reason }, `precheck_${pre.code}`);
  }

  // Identical file seen before: reuse the earlier outcome instead of paying again.
  const { data: prior } = await db
    .from('statement_reads')
    .select('status, document_id')
    .eq('user_id', user.id)
    .eq('file_hash', pre.hash)
    .in('status', ['read', 'needs_review', 'rejected_gatekeeper'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (prior?.status === 'rejected_gatekeeper') {
    await record('rejected_gatekeeper', true);
    return finish(422, 'failed', { error: 'not_a_statement', message: PRECHECK_MESSAGES.not_a_statement }, 'gatekeeper_reused');
  }
  if (prior?.document_id && prior.document_id !== documentId) {
    const copied = await copyReading(db, prior.document_id, documentId);
    if (copied) {
      await record(copied === 'ready' ? 'read' : 'needs_review', true);
      return json(200, { document_id: documentId, status: copied, reused: true });
    }
    // The earlier upload was deleted (or is unfinished): read this one normally.
  }

  // HEIC photos must be JPEG before any Claude call (the API can't read HEIC).
  const files: StatementFile[] = [];
  for (let i = 0; i < uploads.length; i++) {
    const file = toStatementFile(uploads[i], pre.files[i].kind);
    // Safety net: the app converts photos to JPEG before upload (apps/mobile/src/upload/prepare-photo.ts), so HEIC
    // only arrives from an old app version or a direct call. Turned away before any paid call.
    if (!file) {
      // Recorded as failed, not a rejection: an outdated app isn't junk, and shouldn't count toward a block.
      await record('failed');
      return finish(422, 'failed', { error: 'heic_not_supported', message: PRECHECK_MESSAGES.unsupported_type }, 'heic_not_converted');
    }
    files.push(file);
  }

  const anthropic = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY')! });
  const apiFailure = async (stage: string, error: unknown) => {
    // Typed API errors: status only, never the error body.
    const code = error instanceof Anthropic.APIError ? `${stage}_api_${error.status ?? 'error'}` : `${stage}_unreachable`;
    await record('failed'); // TODO(supabase): requeue with backoff on 429/529 instead of failing
    return finish(502, 'failed', { error: code, message: MESSAGES.tryAgain }, code);
  };

  // ── 4. Gatekeeper (page 1, cheap model) ───────────────────────────────────────────────────────────────────────
  let gate;
  try {
    gate = await runGatekeeper(anthropic, files, config);
  } catch (error) {
    return apiFailure('gatekeeper', error);
  }
  costMicro += gate.costMicroCents;
  await saveProgress();
  if (gate.verdict === 'error') {
    await record('failed');
    return finish(502, 'failed', { error: `gatekeeper_${gate.error}`, message: gate.message }, `gatekeeper_${gate.error}`);
  }
  if (gate.verdict === 'no') {
    await record('rejected_gatekeeper');
    return finish(422, 'failed', { error: 'not_a_statement', reason: gate.reason, message: gate.message }, `gatekeeper_${gate.reason}`);
  }

  // ── 5. Full read (every page, reader model) ───────────────────────────────────────────────────────────────────
  let result;
  try {
    result = await extractStatement(anthropic, files, config);
  } catch (error) {
    return apiFailure('reader', error);
  }
  costMicro += result.costMicroCents;
  if (!result.ok) {
    await record('failed');
    return finish(502, 'failed', { error: `extraction_${result.error}`, message: MESSAGES.tryAgain }, `extraction_${result.error}`);
  }
  const { extraction } = result;

  const { data: dictRows, error: dictError } = await db.from('fee_dictionary').select('alias, fee_type, bucket');
  if (dictError) {
    await record('failed');
    return finish(502, 'failed', { error: 'dictionary_unavailable', message: MESSAGES.tryAgain }, 'dictionary_unavailable');
  }
  const dictionary: FeeDictionaryEntry[] = (dictRows ?? []).map((r) => ({ alias: r.alias, feeType: r.fee_type, bucket: r.bucket }));
  const statement = toStatementData(extraction, dictionary);
  const breakdown = buildBreakdown(statement);
  const confidence = scoreExtraction(extraction);

  // TODO(supabase): do these writes in one transaction (a SECURITY DEFINER RPC such as
  // store_statement_reading(document_id, summary jsonb, items jsonb)) so a failure can't leave half a reading.
  // Rule 10: that RPC ships as a new migration.
  const interchangeIsEstimate =
    extraction.pricingModel === 'tiered' ||
    extraction.pricingModel === 'flat_rate' ||
    statement.lineItems.some((i) => i.bucket === 'interchange' && i.isEstimate);
  const { error: summaryError } = await db.from('statement_summaries').upsert({
    document_id: documentId,
    pricing_model: extraction.pricingModel,
    total_volume_cents: extraction.totalVolumeCents,
    transaction_count: extraction.transactionCount,
    total_fees_cents: breakdown.totalFeesCents,
    interchange_is_estimate: interchangeIsEstimate,
    // TODO: card_mix ({visa, mastercard, amex, discover} shares) once the extraction schema reads it.
  });
  await db.from('line_items').delete().eq('document_id', documentId);
  const { error: itemsError } = await db.from('line_items').insert(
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
  if (summaryError || itemsError) {
    await record('failed');
    return finish(500, 'failed', { error: 'write_failed', message: MESSAGES.tryAgain }, 'write_failed');
  }

  // Rule 9: low confidence is held for an admin. TODO(supabase): store confidence.reasons for the review queue
  // (needs a column or table: new migration).
  const docStatus = confidence.needsReview ? 'needs_review' : 'ready';
  await db
    .from('documents')
    .update({
      status: docStatus,
      confidence: confidence.score,
      processor_name: extraction.processorName,
      ...periodFor(extraction.statementMonth),
      error: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', documentId);

  // ── 6. Record the read and its cost ───────────────────────────────────────────────────────────────────────────
  await record(confidence.needsReview ? 'needs_review' : 'read');
  // TODO(supabase): when ready, kick off the analysis (analyses / savings_options) job.
  return json(200, { document_id: documentId, status: docStatus });
});
