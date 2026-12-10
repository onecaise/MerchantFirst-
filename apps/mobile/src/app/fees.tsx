import { buildBreakdown, SAMPLE_EXPLANATIONS, type LineItem } from '@savings/engine';
import { StyleSheet, View } from 'react-native';
import { Card } from '@/components/card';
import { bucketColorKey, bucketLabel } from '@/components/fee-ring';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { sampleStatement } from '@/data/sample';
import { money } from '@/format';
import { space, useColors } from '@/theme';

const ORDER = ['junk', 'processor_markup', 'card_brand', 'interchange'] as const;
const NOTE = {
  junk: 'Often removable. Ask your processor to drop these.',
  processor_markup: "Your processor's own charges. This is the part you can negotiate.",
  card_brand: 'Charged by Visa, Mastercard and others. The same at every processor.',
  interchange: 'Paid to the card-issuing bank. The same at every processor.',
} as const;

/** Detail screen: every fee, grouped by bucket, each explained in one sentence. Junk first. */
export default function Fees() {
  const c = useColors();
  const b = buildBreakdown(sampleStatement);
  return (
    <Screen>
      {ORDER.map((bucket) => {
        const items = sampleStatement.lineItems.filter((i) => i.bucket === bucket);
        if (!items.length) return null;
        return (
          <View key={bucket} style={{ gap: space.s2 }}>
            <View style={styles.header}>
              <View style={[styles.dot, { backgroundColor: c[bucketColorKey[bucket]] }]} />
              <Text variant="headline" style={{ flex: 1 }}>{bucketLabel[bucket]}</Text>
              <Text variant="headline" style={{ fontVariant: ['tabular-nums'] }}>{money(b.buckets[bucket])}</Text>
            </View>
            <Text variant="caption" tone="inkMuted">{NOTE[bucket]}</Text>
            <Card tint={bucket === 'junk' ? 'warning' : undefined} style={{ gap: space.s4 }}>
              {items.map((i) => <FeeRow key={i.rawName} item={i} />)}
            </Card>
          </View>
        );
      })}
    </Screen>
  );
}

function FeeRow({ item }: { item: LineItem }) {
  return (
    <View style={{ gap: space.s1 }}>
      <View style={styles.header}>
        <Text variant="body" style={{ flex: 1 }}>{item.rawName}</Text>
        <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>{money(item.amountCents)}</Text>
      </View>
      {item.feeType && SAMPLE_EXPLANATIONS[item.feeType] ? (
        <Text variant="label" tone="inkMuted">{SAMPLE_EXPLANATIONS[item.feeType]}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.s2 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
