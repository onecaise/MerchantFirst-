import { averageStatements, buildBreakdown } from '@savings/engine';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '@/components/button';
import { Card } from '@/components/card';
import { bucketColorKey, FeeRing } from '@/components/fee-ring';
import { PressableScale } from '@/components/pressable-scale';
import { Screen } from '@/components/screen';
import { ShareButton } from '@/components/share-button';
import { Text } from '@/components/text';
import { sampleStatement, sampleStatementFor, sampleStatementInfo } from '@/data/sample';
import { money, money0, moneyTrim, percent } from '@/format';
import { space, useColors } from '@/theme';
import { feeCheckTitle, parseDocumentIds } from '@/upload/months';

/** Fee type labels as the Breakdown.png cards print them. */
const CARDS = [
  { bucket: 'interchange', label: 'Interchange' },
  { bucket: 'card_brand', label: 'Card brands' },
  { bucket: 'processor_markup', label: 'Processor markup' },
  { bucket: 'junk', label: 'Junk fees' },
] as const;

/**
 * Fee Check (Breakdown.png): statement month in the header with a share button, the fee ring as hero,
 * the four fee types as a 2×2 grid, and the junk fee card below. Details one tap deeper.
 *
 * `documentIds` (from Reading): one per month. Two or three months are combined with the engine's
 * averageStatements, and the header says "Average of 3 months".
 */
export default function FeeCheck() {
  const c = useColors();
  const { documentIds } = useLocalSearchParams<{ documentIds?: string }>();
  const ids = parseDocumentIds(documentIds);
  const statements = ids.length > 0 ? ids.map(sampleStatementFor) : [sampleStatement];
  const b = buildBreakdown(averageStatements(statements));
  const junkCount = b.junkFees.length;
  const month = sampleStatementInfo.month;
  const title = feeCheckTitle(statements.length, month);
  const summary =
    statements.length > 1
      ? `My average monthly card fees over ${statements.length} months: ${money(b.totalFeesCents)} on ${money0(b.totalVolumeCents)} of sales, a ${percent(b.effectiveRateBps)} effective rate.`
      : `My card fees for ${month}: ${money(b.totalFeesCents)} on ${money0(b.totalVolumeCents)} of sales, a ${percent(b.effectiveRateBps)} effective rate.`;
  return (
    <Screen footer={<PrimaryButton title="Find ways to pay less" onPress={() => router.push('/questions/1')} />}>
      <Stack.Screen options={{ title, headerRight: () => <ShareButton message={summary} /> }} />

      <View style={styles.hero}>
        <FeeRing buckets={b.buckets} size={220}>
          <Text variant="figureXl">{percent(b.effectiveRateBps)}</Text>
          <Text variant="label" tone="inkMuted">effective rate</Text>
        </FeeRing>
        <Text tone="inkMuted" style={styles.center}>
          <Text variant="headline">{money(b.totalFeesCents)}</Text> in fees on {money0(b.totalVolumeCents)} of sales
        </Text>
      </View>

      <View style={styles.grid}>
        {CARDS.map(({ bucket, label }) => (
          <PressableScale
            key={bucket}
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${money(b.buckets[bucket])}. See line items`}
            onPress={() => router.push('/fees')}
            style={styles.cell}>
            <Card style={styles.feeCard}>
              <View style={styles.labelRow}>
                <View style={[styles.dot, { backgroundColor: c[bucketColorKey[bucket]] }]} />
                <Text variant="label" tone="inkMuted" style={{ flexShrink: 1 }}>{label}</Text>
              </View>
              <Text variant="figureMd" tone={bucket === 'junk' ? 'warning' : 'ink'}>{moneyTrim(b.buckets[bucket])}</Text>
            </Card>
          </PressableScale>
        ))}
      </View>

      {junkCount > 0 ? (
        <PressableScale
          accessibilityRole="button"
          onPress={() =>
            junkCount === 1
              ? router.push({ pathname: '/fee', params: { name: b.junkFees[0]!.rawName } })
              : router.push('/fees')
          }>
          <Card tint="warning" style={styles.junkRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="headline">{junkCount === 1 ? '1 fee you can drop' : `${junkCount} fees you can drop`}</Text>
              <Text variant="label" tone="inkMuted">Ask your processor to remove {junkCount === 1 ? 'it' : 'them'}</Text>
            </View>
            <SymbolView name="chevron.right" size={16} weight="semibold" tintColor={c.warning} />
          </Card>
        </PressableScale>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.s6, paddingTop: space.s4 },
  center: { textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s3 },
  cell: { flexBasis: '45%', flexGrow: 1 },
  feeCard: { gap: space.s1, paddingVertical: space.s4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: space.s2 },
  dot: { width: space.s2, height: space.s2, borderRadius: space.s1 },
  junkRow: { flexDirection: 'row', alignItems: 'center', gap: space.s3, paddingVertical: space.s4 },
});
