import { detectKind, PRECHECK_LIMITS, type UploadFacts } from '@savings/reader/rules';
import { File } from 'expo-file-system';
import { PDFDocument } from 'pdf-lib';

/**
 * What the app can learn about a file on the phone, for the app-side precheck (src/upload/pages.ts). Anything it
 * can't learn comes back null and is left to the server, which checks everything again. Nothing here leaves the
 * phone and nothing is logged (rule 7).
 */

function sizeOf(file: File): number | null {
  try {
    return file.size;
  } catch {
    return null;
  }
}

/** A converted photo (always a JPEG from prepareUploadFiles): one page, its size on disk. */
export function photoFacts(uri: string): UploadFacts {
  return { kind: 'jpeg', bytes: sizeOf(new File(uri)), pages: 1 };
}

/**
 * A picked PDF: its type from its first bytes (like the server, not from its name) and its page count.
 * Files over the size limit aren't opened: the size alone turns them away.
 */
export async function pdfFacts(uri: string): Promise<UploadFacts> {
  const file = new File(uri);
  const bytes = sizeOf(file);
  if (bytes !== null && bytes > PRECHECK_LIMITS.maxBytes) return { kind: 'pdf', bytes, pages: null };
  let data: Uint8Array;
  try {
    data = await file.bytes();
  } catch {
    return { kind: 'pdf', bytes, pages: null };
  }
  const kind = detectKind(data.subarray(0, 16));
  if (kind !== 'pdf') return { kind, bytes: bytes ?? data.length, pages: kind ? 1 : null };
  return { kind, bytes: bytes ?? data.length, pages: await countPdfPages(data) };
}

/** Page count, or null if pdf-lib can't open it (the server's PDF reader decides then). */
async function countPdfPages(data: Uint8Array): Promise<number | null> {
  try {
    const doc = await PDFDocument.load(data, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false });
    return doc.getPageCount();
  } catch {
    return null;
  }
}
