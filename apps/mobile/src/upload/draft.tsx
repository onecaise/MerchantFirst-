import { PRECHECK_LIMITS, type UploadCheck } from '@savings/reader/rules';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { photoFacts, pdfFacts } from './inspect';
import { checkDraft, draftId, MAX_PDFS, moveItem, pageCount, pdfCount, removeItem, replaceItem, type DraftItem } from './pages';
import { prepareUploadFiles, type PreparedPhoto } from './prepare-photo';

/**
 * The statement being added on the Upload screen, shared with the "Your pages" sheet. Holds the page list and
 * runs the pickers: PDFs (expo-document-picker), the camera and the photo library (expo-image-picker). Every
 * photo goes through prepareUploadFiles() (JPEG, at most 2,000 px) as it's added, so thumbnails, sizes and the
 * upload all use the converted file.
 *
 * Permissions are asked for only when needed: the camera on the first scan. The photo library needs none on
 * iOS (the system picker only hands back what the person chooses).
 */

/** A short message on the Upload screen or the pages sheet. `settings`: show "Open Settings". */
export type Notice = { message: string; settings?: boolean } | null;

const MESSAGES = {
  cameraDenied: 'Camera access is off. Turn it on in Settings to scan pages, or choose a PDF instead.',
  photosDenied: 'Photo access is off. Turn it on in Settings to add photos of your statement.',
  tooManyPdfs: `Choose up to ${MAX_PDFS} PDFs, one for each month.`,
  failed: "We couldn't add that. Try again.",
} as const;

interface UploadDraft {
  items: DraftItem[];
  /** The app-side precheck on the current list. */
  check: UploadCheck;
  /** Converting a photo or opening a PDF. */
  busy: boolean;
  notice: Notice;
  dismissNotice(): void;
  scanPage(): Promise<void>;
  retakePage(id: string): Promise<void>;
  choosePhotos(): Promise<void>;
  choosePdfs(): Promise<void>;
  remove(id: string): void;
  move(id: string, delta: -1 | 1): void;
  clear(): void;
}

const Context = createContext<UploadDraft | null>(null);

export function useUploadDraft(): UploadDraft {
  const draft = useContext(Context);
  if (!draft) throw new Error('useUploadDraft needs UploadDraftProvider');
  return draft;
}

async function photoItem(uri: string): Promise<DraftItem> {
  const [file] = (await prepareUploadFiles([{ uri, kind: 'photo' }])) as [PreparedPhoto];
  return { id: draftId(), source: 'photo', file, facts: photoFacts(file.uri), name: null };
}

async function cameraAllowed(): Promise<boolean> {
  const current = await ImagePicker.getCameraPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await ImagePicker.requestCameraPermissionsAsync()).granted;
}

function isPermissionError(error: unknown): boolean {
  return error instanceof Error && /permission/i.test(`${(error as { code?: string }).code ?? ''} ${error.message}`);
}

export function UploadDraftProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<DraftItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  // Pickers present full screen; ignore a second tap while one is open or a photo is converting.
  const working = useRef(false);

  const run = useCallback(async (task: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    setNotice(null);
    try {
      await task();
    } catch (error) {
      setNotice(isPermissionError(error) ? { message: MESSAGES.photosDenied, settings: true } : { message: MESSAGES.failed });
    } finally {
      working.current = false;
      setBusy(false);
    }
  }, []);

  /** Opens the camera; resolves to the converted page, or null if cancelled or not allowed. */
  const takePhoto = useCallback(async (): Promise<DraftItem | null> => {
    if (!(await cameraAllowed())) {
      setNotice({ message: MESSAGES.cameraDenied, settings: true });
      return null;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false });
    if (result.canceled || !result.assets[0]) return null;
    setBusy(true);
    const item = await photoItem(result.assets[0].uri);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    return item;
  }, []);

  const scanPage = useCallback(
    () =>
      run(async () => {
        const item = await takePhoto();
        if (item) setItems((list) => [...list, item]);
      }),
    [run, takePhoto],
  );

  const retakePage = useCallback(
    (id: string) =>
      run(async () => {
        const item = await takePhoto();
        if (item) setItems((list) => replaceItem(list, id, item));
      }),
    [run, takePhoto],
  );

  const choosePhotos = useCallback(
    () =>
      run(async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          orderedSelection: true,
          // Only as many as still fit; the precheck message explains if there are more.
          selectionLimit: Math.max(1, PRECHECK_LIMITS.maxPages - (pageCount(items) ?? items.length)),
          quality: 1,
          exif: false,
        });
        if (result.canceled || result.assets.length === 0) return;
        setBusy(true);
        const added: DraftItem[] = [];
        for (const asset of result.assets) added.push(await photoItem(asset.uri));
        setItems((list) => [...list, ...added]);
      }),
    [run, items],
  );

  const choosePdfs = useCallback(
    () =>
      run(async () => {
        const room = MAX_PDFS - pdfCount(items);
        if (room <= 0) {
          setNotice({ message: MESSAGES.tooManyPdfs });
          return;
        }
        const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', multiple: true, copyToCacheDirectory: true });
        if (result.canceled || result.assets.length === 0) return;
        setBusy(true);
        const added: DraftItem[] = [];
        for (const asset of result.assets.slice(0, room)) {
          added.push({
            id: draftId(),
            source: 'pdf',
            file: { uri: asset.uri, mimeType: 'application/pdf' },
            facts: await pdfFacts(asset.uri),
            name: asset.name,
          });
        }
        setItems((list) => [...list, ...added]);
        if (result.assets.length > room) setNotice({ message: MESSAGES.tooManyPdfs });
      }),
    [run, items],
  );

  const value = useMemo<UploadDraft>(
    () => ({
      items,
      check: checkDraft(items),
      busy,
      notice,
      dismissNotice: () => setNotice(null),
      scanPage,
      retakePage,
      choosePhotos,
      choosePdfs,
      remove: (id) => {
        setItems((list) => removeItem(list, id));
        setNotice(null);
      },
      move: (id, delta) => {
        setItems((list) => moveItem(list, id, delta));
        setNotice(null);
      },
      clear: () => {
        setItems([]);
        setNotice(null);
      },
    }),
    [items, busy, notice, scanPage, retakePage, choosePhotos, choosePdfs],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}
