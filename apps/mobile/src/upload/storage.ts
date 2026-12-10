import type { UploadFile } from './prepare-photo';

/**
 * Uploading a statement. Screens call `uploadStatement` and get back the document id the reader job works on;
 * they don't know where the files go. Today it's a sample that pretends to upload; the Supabase version
 * replaces `sampleUploader` and nothing else changes.
 */
export interface StatementUploader {
  /** Uploads the files in page order and starts reading them. Resolves to the new document's id. */
  uploadStatement(files: UploadFile[]): Promise<string>;
}

/**
 * Sample: waits about a second and returns a fake id, so the flow goes on to Reading → Fee Check with sample data.
 *
 * TODO(supabase): replace with `supabaseUploader`, which will:
 *   1. Make a document id (uuid) and upload each file, in page order, to statements/<uid>/<document id>/: the
 *      private `statements` bucket, object path `<uid>/<document id>/<n>.<pdf|jpg>` (n = 1, 2, 3…; uid = the
 *      signed-in user's auth id, the only folder Storage RLS lets them write to). Content types:
 *      application/pdf and image/jpeg.
 *   2. Insert the `documents` row with that id: owner_id = uid, business_id, kind = 'statement',
 *      storage_paths = the object paths from step 1 in page order (bucket-relative, starting `<uid>/`; the
 *      function rejects any other), status = 'uploaded'.
 *   3. Call the `read-statement` Edge Function with { document_id } and the user's token. It runs the limits
 *      and the server precheck before any paid call; show its `message` (a PRECHECK_MESSAGES or
 *      LIMIT_MESSAGES text) as it is.
 *   If any step fails, remove the files already uploaded so nothing is left behind (rule 7), then throw.
 *   Never log file contents or paths with the document id in them.
 */
const sampleUploader: StatementUploader = {
  async uploadStatement(files) {
    if (files.length === 0) throw new Error('Nothing to upload');
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return `sample-${Date.now().toString(36)}`;
  },
};

const uploader: StatementUploader = sampleUploader;

export function uploadStatement(files: UploadFile[]): Promise<string> {
  return uploader.uploadStatement(files);
}
