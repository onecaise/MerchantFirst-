import { extractText, getDocumentProxy } from 'unpdf';

/**
 * Free checks on an upload, run before any paid AI call. No network, no storage: bytes in, verdict out.
 *
 * Order (cheapest first): something uploaded → total size → file types (by their bytes, not their names) →
 * page count → statement keywords in the PDF text. Photos and scanned PDFs have no text to check; they go to
 * the gatekeeper instead.
 */

export const PRECHECK_LIMITS = {
  maxBytes: 10 * 1024 * 1024,
  maxPages: 12,
  minKeywords: 2,
  /** Less extractable text than this (across all PDFs) means a scan: the keyword check is skipped. */
  minTextChars: 100,
  /** Give up on a PDF that takes longer than this to parse. */
  parseTimeoutMs: 10_000,
} as const;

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
