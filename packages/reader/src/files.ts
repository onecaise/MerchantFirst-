import type { FileKind } from './precheck';
import type { StatementFile, StatementMediaType } from './extract';

/** Base64 without Node's Buffer, so the same code runs in Deno (the Edge Function). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const CLAUDE_MEDIA_TYPES: Record<Exclude<FileKind, 'heic'>, StatementMediaType> = {
  pdf: 'application/pdf',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

/**
 * A prechecked file in the form the Claude API takes. HEIC returns null: the API doesn't accept it, so it has to be
 * converted to JPEG first.
 */
export function toStatementFile(bytes: Uint8Array, kind: FileKind): StatementFile | null {
  if (kind === 'heic') return null;
  return { mediaType: CLAUDE_MEDIA_TYPES[kind], base64: bytesToBase64(bytes) };
}
