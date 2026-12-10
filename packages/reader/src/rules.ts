/**
 * The upload limits and their plain-language messages, shared by the server's precheck (precheck.ts) and the
 * app, which checks a draft before upload so people don't wait for a rejection. No dependencies: the app imports
 * this file on its own (`@savings/reader/rules`) without bundling the PDF parser or the Claude SDK.
 *
 * The server always runs the full precheck; `checkUpload` only gives an early answer from what the app knows.
 */

export const PRECHECK_LIMITS = {
  /** For one document (one month), every file together. Each month is checked on its own. */
  maxBytes: 10 * 1024 * 1024,
  maxPages: 12,
  minKeywords: 2,
  /** Less extractable text than this (across all PDFs) means a scan: the keyword check is skipped. */
  minTextChars: 100,
  /** Give up on a PDF that takes longer than this to parse. */
  parseTimeoutMs: 10_000,
} as const;

export type FileKind = 'pdf' | 'jpeg' | 'png' | 'heic';

export type PrecheckCode =
  | 'no_files'
  | 'too_large'
  | 'unsupported_type'
  | 'password_protected'
  | 'unreadable_pdf'
  | 'too_many_pages'
  | 'not_a_statement';

/** Plain-language reasons the app can show as they are. */
export const PRECHECK_MESSAGES: Record<PrecheckCode, string> = {
  no_files: 'Add your statement to continue.',
  too_large: 'This upload is over 10 MB. Try the PDF from your processor, or take a photo of each page instead.',
  unsupported_type: 'We can read PDFs and photos (JPEG, PNG or HEIC). This file is a different type.',
  password_protected: 'This PDF is password-protected. Remove the password, then upload it again.',
  unreadable_pdf: "We couldn't open this PDF. Try downloading it again from your processor.",
  too_many_pages: 'We read statements of up to 12 pages. Upload just the pages for one month.',
  not_a_statement: "This doesn't look like a card processing statement.",
};

/** What a file is, from its first bytes. Names and declared types are ignored: they are easy to fake. */
export function detectKind(bytes: Uint8Array): FileKind | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (bytes.length >= 5 && ascii(0, 5) === '%PDF-') return 'pdf';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => bytes[i] === b)) return 'png';
  // HEIC/HEIF: an ISO box "ftyp" at byte 4, then a HEIF brand.
  if (bytes.length >= 12 && ascii(4, 8) === 'ftyp' && /^(heic|heix|heim|heis|hevc|hevx|mif1|msf1)$/.test(ascii(8, 12))) return 'heic';
  return null;
}

/** What the app knows about one file before upload. */
export interface UploadFacts {
  /** From `detectKind`: null is a type we can't read. */
  kind: FileKind | null;
  /** null: unknown, the server checks it. */
  bytes: number | null;
  /** Pages in a PDF (a photo is always one). null: unknown, the server checks it. */
  pages: number | null;
}

export type UploadCheck = { ok: true } | { ok: false; code: PrecheckCode; reason: string };

/**
 * The precheck's free checks, in the server's order, on what the app knows: something added → total size →
 * file types → page count. A fact the app couldn't learn is skipped, never guessed. Keyword, password and
 * readability checks need the PDF parser and stay on the server.
 */
export function checkUpload(files: UploadFacts[]): UploadCheck {
  const fail = (code: PrecheckCode): UploadCheck => ({ ok: false, code, reason: PRECHECK_MESSAGES[code] });
  if (files.length === 0 || files.every((f) => f.bytes === 0)) return fail('no_files');
  if (files.reduce((sum, f) => sum + (f.bytes ?? 0), 0) > PRECHECK_LIMITS.maxBytes) return fail('too_large');
  if (files.some((f) => f.kind === null)) return fail('unsupported_type');
  if (files.length > PRECHECK_LIMITS.maxPages) return fail('too_many_pages');
  const knownPages = files.reduce((sum, f) => sum + (f.kind === 'pdf' ? (f.pages ?? 0) : 1), 0);
  if (knownPages > PRECHECK_LIMITS.maxPages) return fail('too_many_pages');
  return { ok: true };
}
