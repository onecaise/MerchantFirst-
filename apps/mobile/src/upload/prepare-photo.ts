import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';

/**
 * Every photo of a statement page goes through here before upload.
 *
 * - HEIC (the iPhone camera's default) becomes JPEG: the Claude API can't read HEIC, and the server turns it away.
 * - The longest side is at most 2,000 px: plenty for printed fee lines, and it keeps uploads well under the 10 MB
 *   limit (a 12-page upload is typically 4–6 MB).
 * - JPEG quality 0.8.
 *
 * Photos already in JPEG or PNG go through it too, so every page arrives in the same shape.
 */
export const PHOTO_UPLOAD = { maxSide: 2000, quality: 0.8 } as const;

export interface PreparedPhoto {
  /** A JPEG in the app's cache directory. */
  uri: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
}

/** The size that fits within maxSide on its longest side, or null if it already fits. Never enlarges. */
export function fitWithin(width: number, height: number, maxSide: number = PHOTO_UPLOAD.maxSide): { width: number; height: number } | null {
  const longest = Math.max(width, height);
  if (longest <= maxSide) return null;
  const scale = maxSide / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export async function preparePhotoForUpload(uri: string): Promise<PreparedPhoto> {
  // Downsample while decoding, so a 48 MP photo is never held in memory at full size.
  const context = ImageManipulator.manipulate(uri, { maxWidth: PHOTO_UPLOAD.maxSide, maxHeight: PHOTO_UPLOAD.maxSide });
  const refs: Array<{ release(): void }> = [context];
  try {
    let image: ImageRef = await context.renderAsync();
    refs.push(image);
    // Decoding may stop short of the exact size; resize to be sure the longest side is within the limit.
    const fit = fitWithin(image.width, image.height);
    if (fit) {
      const resize = ImageManipulator.manipulate(image).resize(fit);
      refs.push(resize);
      image = await resize.renderAsync();
      refs.push(image);
    }
    const saved = await image.saveAsync({ compress: PHOTO_UPLOAD.quality, format: SaveFormat.JPEG });
    return { uri: saved.uri, mimeType: 'image/jpeg', width: saved.width, height: saved.height };
  } finally {
    for (const ref of refs) ref.release();
  }
}

export type PickedFile = { uri: string; kind: 'pdf' } | { uri: string; kind: 'photo' };
export type UploadFile = { uri: string; mimeType: 'application/pdf' } | PreparedPhoto;

/** What the upload sends, in page order: PDFs as they are, every photo converted. */
export async function prepareUploadFiles(files: PickedFile[]): Promise<UploadFile[]> {
  const out: UploadFile[] = [];
  for (const file of files) {
    out.push(file.kind === 'pdf' ? { uri: file.uri, mimeType: 'application/pdf' } : await preparePhotoForUpload(file.uri));
  }
  return out;
}
