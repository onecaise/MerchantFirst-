import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton, SecondaryButton } from '@/components/button';
import { PressableScale } from '@/components/pressable-scale';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { radius, space, useColors } from '@/theme';

/**
 * Add your statement (Upload.png): one big "Scan pages" card, PDF and email beside each other,
 * a page count and "Read statement". Until the backend and scanner exist, scanning adds sample
 * pages and every path reads the sample statement.
 *
 * TODO(scanner, Supabase upload): keep the scanned or picked pages as PickedFile[] and, before uploading to
 * Storage, pass them through prepareUploadFiles() (src/upload/prepare-photo.ts). Every photo, HEIC included,
 * then goes up as a JPEG of at most 2,000 px; the server rejects HEIC.
 */
export default function Upload() {
  const c = useColors();
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const isNew = kind === 'new';
  const [pages, setPages] = useState(0);
  const read = () => router.push('/reading');

  return (
    <Screen
      footer={
        <>
          {pages > 0 ? (
            <View style={styles.pages} accessible accessibilityLabel={`${pages} ${pages === 1 ? 'page' : 'pages'} added`}>
              <View style={styles.thumbs}>
                {Array.from({ length: Math.min(pages, 3) }, (_, i) => (
                  <View key={i} style={[styles.thumb, { backgroundColor: c.surfaceRaised, borderColor: c.line, marginLeft: i ? -space.s4 : 0 }]} />
                ))}
              </View>
              <Text variant="label" tone="inkMuted">{pages} {pages === 1 ? 'page' : 'pages'} added</Text>
            </View>
          ) : null}
          <PrimaryButton title={isNew ? 'Read it' : 'Read statement'} disabled={pages === 0} onPress={read} />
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

      <PressableScale
        accessibilityRole="button"
        accessibilityHint="Opens the camera to scan a page"
        onPress={() => setPages((p) => p + 1)}
        style={[styles.scan, { backgroundColor: c.surfaceRaised }]}>
        <View style={[styles.scanIcon, { backgroundColor: c.brandSoft }]}>
          <SymbolView name="doc.viewfinder" size={48} tintColor={c.brand} />
        </View>
        <View style={{ alignItems: 'center', gap: space.s1 }}>
          <Text variant="headline">Scan pages</Text>
          <Text variant="label" tone="inkMuted">Point your camera at each page</Text>
        </View>
      </PressableScale>

      <View style={styles.row}>
        <SmallOption icon="doc" title="Choose PDF" onPress={read} />
        <SmallOption icon="envelope" title="Forward email" onPress={read} />
      </View>
    </Screen>
  );
}

function SmallOption({ icon, title, onPress }: { icon: React.ComponentProps<typeof SymbolView>['name']; title: string; onPress: () => void }) {
  const c = useColors();
  return (
    <PressableScale accessibilityRole="button" onPress={onPress} style={[styles.small, { backgroundColor: c.surfaceRaised }]}>
      <SymbolView name={icon} size={20} tintColor={c.brand} />
      <Text variant="headline" style={{ flexShrink: 1 }}>{title}</Text>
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
  scan: { borderRadius: radius.lg, alignItems: 'center', gap: space.s6, paddingVertical: space.s12 },
  scanIcon: { width: space.s12 * 2 + space.s6, height: space.s12 * 2 + space.s6, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: space.s3 },
  small: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s3, minHeight: space.s12 + space.s4, borderRadius: radius.lg, paddingHorizontal: space.s3 },
  pages: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s3, paddingBottom: space.s1 },
  thumbs: { flexDirection: 'row' },
  thumb: { width: space.s6, height: space.s8, borderRadius: radius.sm / 2, borderWidth: StyleSheet.hairlineWidth },
  privacy: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: space.s2, paddingHorizontal: space.s4, paddingTop: space.s1 },
  privacyText: { flexShrink: 1, textAlign: 'center' },
  dev: { gap: space.s2 },
});
