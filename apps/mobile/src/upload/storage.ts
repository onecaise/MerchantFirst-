import type { UploadFile } from './prepare-photo';

/**
 * Uploading statements, one month at a time. A month is one document: one PDF, or a set of photographed pages.
 * Screens call `uploadStatement` once per month and get back that month's document id, which the reader job works
 * on; they don't know where the files go. Today it's a sample that pretends to upload; the Supabase version
 * replaces `sampleUploader` and nothing else changes.
 */
export interface StatementUploader {
  /** Uploads one month's files in page order and starts reading them. Resolves to the new document's id. */
  uploadStatement(files: UploadFile[]): Promise<string>;
}

/**
 * Sample: waits about a second and returns a fake id, so the flow goes on to Reading → Fee Check with sample data.
 *
 * TODO(supabase): replace with `supabaseUploader`. Each call is one month: one Storage folder, one `documents`
 * row and one `read-statement` call. The Upload screen calls it once per month (up to 3), so each month gets its
 * own reservation, is held to the limits on its own (10 MB, 12 pages) and counts as one read. It will:
 *   1. Make a document id (uuid) and upload each of this month's files, in page order, to the month's own
 *      folder: the private `statements` bucket, object path `<uid>/<document id>/<n>.<pdf|jpg>` (n = 1, 2, 3…;
 *      uid = the signed-in user's auth id, the only folder Storage RLS lets them write to). Content types:
 *      application/pdf and image/jpeg.
 *   2. Insert the month's `documents` row with that id: owner_id = uid, business_id, kind = 'statement',
 *      storage_paths = the object paths from step 1 in page order (bucket-relative, starting `<uid>/`; the
 *      function rejects any other), status = 'uploaded'.
 *   3. Call the `read-statement` Edge Function with { document_id } and the user's token. It reserves this
 *      month's read and runs the limits and the server precheck before any paid call; show its `message` (a
 *      PRECHECK_MESSAGES or LIMIT_MESSAGES text) as it is, naming the month it's about.
 *   If any step fails, remove this month's files already uploaded so nothing is left behind (rule 7), then throw.
 *   Months uploaded before it stay uploaded and keep reading; the Upload screen retries only the rest.
 *   Never log file contents or paths with the document id in them.
 */
const sampleUploader: StatementUploader = {
  async uploadStatement(files) {
    if (files.length === 0) throw new Error('Nothing to upload');
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return `sample-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  },
};

const uploader: StatementUploader = sampleUploader;

/** Uploads one month and returns its document id. */
export function uploadStatement(files: UploadFile[]): Promise<string> {
  return uploader.uploadStatement(files);
}
