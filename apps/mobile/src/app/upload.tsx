import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { PrimaryButton, SecondaryButton } from '@/components/button';
import { Notice } from '@/components/notice';
import { PressableScale } from '@/components/pressable-scale';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { radius, space, useColors } from '@/theme';
import { useUploadDraft } from '@/upload/draft';
import { addedLabel, type DraftItem } from '@/upload/pages';
import { uploadStatement } from '@/upload/storage';

const UPLOAD_FAILED = "We couldn't upload your statement. Check your connection and try again.";

/**
 * Add your statement (Upload.png): one big "Scan pages" card, PDF and email beside each other, the pages added
 * and "Read statement".
 *
 * - Scan pages: the camera, one page at a time; "Choose from Photos" for pages already photographed.
 * - Choose PDF: up to 3, one per month.
 * - Forward email: coming soon.
 * - "N pages added" opens Your pages (pages.tsx): thumbnails, reorder, retake, remove.
 *
 * The same limits as the server's precheck are checked here first (src/upload/pages.ts), with the same messages,
 * so nobody waits for a rejection. Then uploadStatement() (src/upload/storage.ts) and on to Reading.
 */
export default function Upload() {
  const c = useColors();
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const isNew = kind === 'new';
  const draft = useUploadDraft();
  const { items, check, busy } = draft;
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const read = async () => {
    if (!check.ok || uploading) return;
    setUploading(true);
    setUploadError(null);
    try {
      const documentId = await uploadStatement(items.map((i) => i.file));
      draft.clear();
      router.push({ pathname: '/reading', params: { documentId } });
    } catch {
      setUploadError(UPLOAD_FAILED);
    } finally {
      setUploading(false);
    }
  };

  // One message at a time: what just happened, then why the upload can't go yet, then an upload failure.
  const notice = draft.notice ?? (items.length > 0 && !check.ok ? { message: check.reason } : uploadError ? { message: uploadError } : null);
  const locked = busy || uploading;

  return (
    <Screen
      footer={
        <>
          {busy ? (
            <View style={styles.pages} accessible accessibilityLabel="Adding page">
              <ActivityIndicator color={c.inkMuted} />
              <Text variant="label" tone="inkMuted">Adding page…</Text>
            </View>
          ) : items.length > 0 ? (
            <PagesAdded items={items} disabled={uploading} />
          ) : null}
          <PrimaryButton
            title={uploading ? 'Uploading…' : isNew ? 'Read it' : 'Read statement'}
            disabled={items.length === 0 || !check.ok || locked}
            onPress={() => void read()}
          />
          <View style={styles.privacy}>
            <SymbolView name="lock.fill" size={12} tintColor={c.inkMuted} />
            <Text variant="caption" tone="inkMuted" style={styles.privacyText}>
              Your statement stays private. Processors only see an anonymous summary if you ask for quotes.
            </Text>
          </View>
          {__DEV__ ? <DevPreviews /> : null}
        </>
      }>
      <Stack.Screen options={{ title: isNew ? 'Add your quote' : 'Add your statement' }} />
      <Text tone="inkMuted" style={{ marginTop: -space.s4 }}>
        {isNew ? 'Your quote or contract, every page.' : 'One full month, every page.'}
      </Text>

      <View style={[styles.scanCard, { backgroundColor: c.surfaceRaised }]}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Scan pages"
          accessibilityHint="Opens the camera to take a photo of one page"
          accessibilityState={{ disabled: locked }}
          disabled={locked}
          onPress={() => void draft.scanPage()}
          style={styles.scan}>
          <View style={[styles.scanIcon, { backgroundColor: c.brandSoft }]}>
            <SymbolView name="doc.viewfinder" size={48} tintColor={c.brand} />
          </View>
          <View style={styles.scanText}>
            <Text variant="headline">Scan pages</Text>
            <Text variant="label" tone="inkMuted" style={styles.center}>Point your camera at each page</Text>
          </View>
        </PressableScale>
        <PressableScale
          accessibilityRole="button"
          accessibilityState={{ disabled: locked }}
          disabled={locked}
          onPress={() => void draft.choosePhotos()}
          style={styles.photos}>
          <Text variant="label" tone="brand">Choose from Photos</Text>
        </PressableScale>
      </View>

      <View style={styles.row}>
        <SmallOption icon="doc" title="Choose PDF" disabled={locked} onPress={() => void draft.choosePdfs()} />
        <SmallOption icon="envelope" title="Forward email" detail="Coming soon" disabled />
      </View>

      {notice ? <Notice message={notice.message} settings={'settings' in notice ? notice.settings : undefined} /> : null}
    </Screen>
  );
}

/** Up to three page thumbnails stacked, and "N pages added". Opens Your pages. */
function PagesAdded({ items, disabled }: { items: DraftItem[]; disabled: boolean }) {
  const c = useColors();
  const label = addedLabel(items);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Shows your pages to reorder, retake or remove them"
      disabled={disabled}
      onPress={() => router.push('/pages')}
      style={styles.pages}>
      <View style={styles.thumbs}>
        {items.slice(-3).map((item, i) => (
          <View
            key={item.id}
            style={[styles.thumb, { backgroundColor: c.surfaceRaised, borderColor: c.line, marginLeft: i ? -space.s4 : 0 }]}>
            {item.source === 'photo' ? (
              <Image source={{ uri: item.file.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <SymbolView name="doc.fill" size={14} tintColor={c.inkMuted} />
            )}
          </View>
        ))}
      </View>
      <Text variant="label" tone="inkMuted">{label}</Text>
      <SymbolView name="chevron.right" size={12} weight="semibold" tintColor={c.inkMuted} />
    </PressableScale>
  );
}

function SmallOption({
  icon,
  title,
  detail,
  disabled,
  onPress,
}: {
  icon: React.ComponentProps<typeof SymbolView>['name'];
  title: string;
  detail?: string;
  disabled?: boolean;
  onPress?: () => void;
}) {
  const c = useColors();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.small, { backgroundColor: c.surfaceRaised }]}>
      <SymbolView name={icon} size={20} tintColor={disabled && detail ? c.inkMuted : c.brand} />
      <View style={styles.smallText}>
        <Text variant="headline" tone={disabled && detail ? 'inkMuted' : 'ink'}>{title}</Text>
        {detail ? <Text variant="caption" tone="inkMuted">{detail}</Text> : null}
      </View>
    </PressableScale>
  );
}

/** Development builds only: jump to the reader's other outcomes with the sample statement. */
function DevPreviews() {
  return (
    <View style={styles.dev}>
      <SecondaryButton title="Preview: double-checking" onPress={() => router.push({ pathname: '/reading', params: { outcome: 'review' } })} />
      <SecondaryButton title="Preview: can't read" onPress={() => router.push({ pathname: '/reading', params: { outcome: 'cant-read' } })} />
    </View>
  );
}

const styles = StyleSheet.create({
  scanCard: { borderRadius: radius.lg, overflow: 'hidden' },
  scan: { alignItems: 'center', gap: space.s6, paddingTop: space.s12, paddingBottom: space.s4, paddingHorizontal: space.s4 },
  scanIcon: { width: space.s12 * 2 + space.s6, height: space.s12 * 2 + space.s6, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  scanText: { alignItems: 'center', gap: space.s1 },
  center: { textAlign: 'center' },
  photos: { minHeight: space.rowHeight, alignItems: 'center', justifyContent: 'center', paddingBottom: space.s6 },
  row: { flexDirection: 'row', gap: space.s3 },
  small: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s3, minHeight: space.s12 + space.s4, borderRadius: radius.lg, paddingHorizontal: space.s3, paddingVertical: space.s2 },
  smallText: { flexShrink: 1 },
  pages: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s3, minHeight: space.rowHeight },
  thumbs: { flexDirection: 'row' },
  thumb: { width: space.s6, height: space.s8, borderRadius: radius.sm / 2, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  privacy: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: space.s2, paddingHorizontal: space.s4, paddingTop: space.s1 },
  privacyText: { flexShrink: 1, textAlign: 'center' },
  dev: { gap: space.s2 },
});
