import { Button as SwiftButton, Divider as SwiftDivider, Host, Menu } from '@expo/ui/swift-ui';
import { frame, labelStyle, tint } from '@expo/ui/swift-ui/modifiers';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PrimaryButton, SecondaryButton } from '@/components/button';
import { Card } from '@/components/card';
import { Notice } from '@/components/notice';
import { PressableScale } from '@/components/pressable-scale';
import { Text } from '@/components/text';
import { radius, space, useColors } from '@/theme';
import { useUploadDraft } from '@/upload/draft';
import { addedLabel, itemTitle, pdfDetail, type DraftItem } from '@/upload/pages';

const THUMB_WIDTH = space.s8 + space.s3;
const THUMB_HEIGHT = space.s12 + space.s4;

/**
 * Your pages: a form sheet from "N pages added" on the Upload screen. Every page in reading order, with a
 * thumbnail and a menu to move it, retake it (photos) or remove it. "Scan another page" adds to the end.
 * Rows slide into place when reordered (layout animations follow Reduce Motion).
 */
export default function Pages() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const draft = useUploadDraft();
  const { items, check, busy } = draft;
  const notice = draft.notice ?? (items.length > 0 && !check.ok ? { message: check.reason } : null);

  return (
    <View style={{ flex: 1, backgroundColor: c.surfaceSunken }}>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: space.s1 }}>
          <Text variant="title" accessibilityRole="header">Your pages</Text>
          <Text variant="label" tone="inkMuted">{items.length ? `${addedLabel(items)}, read in this order` : 'Nothing added yet'}</Text>
        </View>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={space.s2}
          onPress={() => router.back()}
          style={[styles.close, { backgroundColor: c.surfaceRaised }]}>
          <SymbolView name="xmark" size={14} weight="bold" tintColor={c.inkMuted} />
        </PressableScale>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {items.length === 0 ? (
          <Card style={styles.empty}>
            <SymbolView name="doc.viewfinder" size={36} tintColor={c.inkMuted} />
            <Text tone="inkMuted" style={styles.center}>Scan a page or choose a PDF to see it here.</Text>
          </Card>
        ) : (
          <Card style={styles.list}>
            {items.map((item, index) => (
              <Animated.View key={item.id} entering={FadeIn} exiting={FadeOut} layout={LinearTransition}>
                {index > 0 ? <View style={[styles.separator, { backgroundColor: c.line }]} /> : null}
                <PageRow item={item} items={items} index={index} disabled={busy} />
              </Animated.View>
            ))}
          </Card>
        )}
        {notice ? <Notice message={notice.message} settings={'settings' in notice ? notice.settings : undefined} /> : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.s4) }]}>
        <SecondaryButton title={busy ? 'Adding page…' : 'Scan another page'} onPress={() => (busy ? undefined : void draft.scanPage())} />
        <PrimaryButton title="Done" onPress={() => router.back()} />
      </View>
    </View>
  );
}

function PageRow({ item, items, index, disabled }: { item: DraftItem; items: DraftItem[]; index: number; disabled: boolean }) {
  const c = useColors();
  const title = itemTitle(items, item.id);
  return (
    <View style={styles.row}>
      <View style={[styles.thumb, { backgroundColor: c.surfaceSunken, borderColor: c.line }]}>
        {item.source === 'photo' ? (
          <Image source={{ uri: item.file.uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
        ) : (
          <SymbolView name="doc.fill" size={22} tintColor={c.inkMuted} />
        )}
      </View>
      <View style={styles.rowText}>
        <Text variant="headline" numberOfLines={2}>{title}</Text>
        {item.source === 'pdf' ? <Text variant="caption" tone="inkMuted">{pdfDetail(item)}</Text> : null}
      </View>
      <PageActions item={item} title={title} first={index === 0} last={index === items.length - 1} disabled={disabled} />
    </View>
  );
}

type PageAction = { key: string; label: string; icon: 'arrow.up' | 'arrow.down' | 'camera' | 'trash'; run: () => void };

/** iOS: a native menu. Elsewhere: the same actions as icon buttons. */
function PageActions({ item, title, first, last, disabled }: { item: DraftItem; title: string; first: boolean; last: boolean; disabled: boolean }) {
  const c = useColors();
  const draft = useUploadDraft();
  const actions: PageAction[] = [];
  if (!first) actions.push({ key: 'up', label: 'Move up', icon: 'arrow.up', run: () => draft.move(item.id, -1) });
  if (!last) actions.push({ key: 'down', label: 'Move down', icon: 'arrow.down', run: () => draft.move(item.id, 1) });
  if (item.source === 'photo' && !disabled) actions.push({ key: 'retake', label: 'Retake', icon: 'camera', run: () => void draft.retakePage(item.id) });
  const remove = () => draft.remove(item.id);

  if (Platform.OS === 'ios') {
    return (
      <Host style={styles.menuHost}>
        <Menu
          label={`Actions for ${title}`}
          systemImage="ellipsis.circle"
          modifiers={[labelStyle('iconOnly'), tint(c.brand), frame({ width: space.rowHeight, height: space.rowHeight })]}>
          {actions.map((a) => (
            <SwiftButton key={a.key} label={a.label} systemImage={a.icon} onPress={a.run} />
          ))}
          {actions.length ? <SwiftDivider /> : null}
          <SwiftButton label="Remove" systemImage="trash" role="destructive" onPress={remove} />
        </Menu>
      </Host>
    );
  }

  return (
    <View style={styles.iconActions}>
      {[...actions, { key: 'remove', label: 'Remove', icon: 'trash', run: remove } satisfies PageAction].map((a) => (
        <PressableScale key={a.key} accessibilityRole="button" accessibilityLabel={`${a.label}, ${title}`} onPress={a.run} style={styles.iconButton}>
          <SymbolView name={a.icon} size={18} tintColor={a.key === 'remove' ? c.inkMuted : c.brand} />
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s3, paddingHorizontal: space.s6, paddingTop: space.s8, paddingBottom: space.s4 },
  close: { width: space.s8, height: space.s8, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: space.s4, paddingBottom: space.s6, gap: space.s4 },
  empty: { alignItems: 'center', paddingVertical: space.s8 },
  center: { textAlign: 'center' },
  list: { paddingVertical: space.s1, gap: 0 },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: THUMB_WIDTH + space.s3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s3, paddingVertical: space.s2 },
  thumb: { width: THUMB_WIDTH, height: THUMB_HEIGHT, borderRadius: radius.sm / 2, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: space.s1 / 2 },
  menuHost: { width: space.rowHeight, height: space.rowHeight },
  iconActions: { flexDirection: 'row' },
  iconButton: { width: space.rowHeight, height: space.rowHeight, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: space.s4, paddingTop: space.s3, gap: space.s2 },
});
