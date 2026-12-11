import type { Bucket, LineItem } from '@savings/engine';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { sampleStatementInfo } from '@/data/sample';
import { money } from '@/format';
import { useAnalysis } from '@/state/analysis';
import { analysisSource } from '@/state/combined';
import { radius, space, useColors } from '@/theme';

/** The header search bar shows only above this many line items. */
const SEARCH_MIN_ITEMS = 15;

/** Section order and headers from LineItems.png. */
const SECTIONS: Array<{ bucket: Exclude<Bucket, 'unknown'>; header: string }> = [
  { bucket: 'interchange', header: 'Interchange · set by card networks' },
  { bucket: 'card_brand', header: 'Card brand fees' },
  { bucket: 'processor_markup', header: 'Processor markup · negotiable' },
  { bucket: 'junk', header: 'Junk fees · ask to remove' },
];

/**
 * All line items (LineItems.png): inset grouped sections by fee type; native header search above 15 items.
 * Names print exactly as the processor wrote them. Every fee opens its explanation sheet.
 */
export default function Fees() {
  const c = useColors();
  const [query, setQuery] = useState('');
  const a = useAnalysis();
  const b = a.breakdown;
  const items = a.combined.lineItems;
  const searchable = items.length > SEARCH_MIN_ITEMS;
  const q = searchable ? query.trim().toLowerCase() : '';
  const shown = q ? items.filter((i) => i.rawName.toLowerCase().includes(q)) : items;
  const footnote =
    a.months.length > 1
      ? `Each amount is the monthly average of ${analysisSource(a)}.`
      : `Read from ${sampleStatementInfo.pages} pages of ${analysisSource(a)}.`;

  return (
    <Screen>
      <Stack.Screen
        options={{
          // Search only pays off on a long statement; a short list is quicker to scan.
          headerSearchBarOptions: searchable
            ? {
                placeholder: `Search ${items.length} items`,
                hideWhenScrolling: false,
                onChangeText: (e) => setQuery(e.nativeEvent.text),
                onCancelButtonPress: () => setQuery(''),
              }
            : undefined,
        }}
      />

      {SECTIONS.map(({ bucket, header }) => {
        const rows = shown.filter((i) => i.bucket === bucket);
        if (!rows.length) return null;
        const junk = bucket === 'junk';
        return (
          <View key={bucket} style={{ gap: space.s2 }}>
            <View style={styles.sectionHeader}>
              <Text variant="caption" tone="inkMuted" style={{ flex: 1 }}>{header}</Text>
              <Text variant="caption" tone={junk ? 'warning' : 'inkMuted'} style={styles.num}>{money(b.buckets[bucket])}</Text>
            </View>
            <View style={[styles.group, { backgroundColor: c.surfaceRaised }]}>
              {rows.map((item, i) => (
                <Row key={item.rawName} item={item} junk={junk} first={i === 0} />
              ))}
            </View>
          </View>
        );
      })}

      {shown.length === 0 ? (
        <Text tone="inkMuted" style={{ textAlign: 'center' }}>No line items match "{query.trim()}"</Text>
      ) : null}

      <Text variant="caption" tone="inkMuted" style={styles.sectionHeader}>
        Names are shown as your processor prints them. {footnote}
      </Text>
    </Screen>
  );
}

function Row({ item, junk, first }: { item: LineItem; junk: boolean; first: boolean }) {
  const c = useColors();
  const content = (
    <View style={[styles.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }]}>
      <Text style={{ flex: 1 }}>{item.rawName}</Text>
      <Text tone={junk ? 'warning' : 'ink'} style={styles.num}>{money(item.amountCents)}</Text>
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={junk ? 'Explains the fee and how to get it removed' : 'Explains the fee'}
      onPress={() => router.push({ pathname: '/fee', params: { name: item.rawName } })}
      style={({ pressed }) => (pressed ? { backgroundColor: c.surfaceSunken } : null)}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { flexDirection: 'row', paddingHorizontal: space.s4 },
  group: { borderRadius: radius.lg, overflow: 'hidden', paddingLeft: space.s4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s3, minHeight: space.rowHeight + space.s1, paddingVertical: space.s3, paddingRight: space.s4 },
  num: { fontVariant: ['tabular-nums'] },
});
