import { buildBreakdown } from '@savings/engine';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '@/components/button';
import { Card } from '@/components/card';
import { bucketColorKey, bucketLabel, FeeRing } from '@/components/fee-ring';
import { PressableScale } from '@/components/pressable-scale';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { sampleStatement } from '@/data/sample';
import { money, money0, percent } from '@/format';
import { space, useColors } from '@/theme';

const BUCKETS = ['interchange', 'card_brand', 'processor_markup', 'junk'] as const;

/** Fee Check: hero = the fee ring with the effective rate. Two groups below; details one tap deeper. */
export default function FeeCheck() {
  const c = useColors();
  const b = buildBreakdown(sampleStatement);
  const junk = b.buckets.junk;
  return (
    <Screen footer={<PrimaryButton title="Get processing quotes" onPress={() => router.push('/questions/1')} />}>
      <View style={styles.hero}>
        <FeeRing buckets={b.buckets}>
          <Text variant="figureXl">{percent(b.effectiveRateBps)}</Text>
          <Text variant="label" tone="inkMuted">effective rate</Text>
        </FeeRing>
        <Text tone="inkMuted" style={{ textAlign: 'center' }}>
          {money(b.totalFeesCents)} in fees on {money0(b.totalVolumeCents)} of card sales this month
        </Text>
      </View>

      {junk > 0 ? (
        <PressableScale accessibilityRole="button" onPress={() => router.push({ pathname: '/fees', params: { focus: 'junk' } })}>
          <Card tint="warning" style={styles.row}>
            <SymbolView name="exclamationmark.triangle.fill" size={22} tintColor={c.warning} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="headline">{b.junkFees.length} junk fees to drop</Text>
              <Text variant="label" tone="inkMuted">{money(junk)} a month · {money0(junk * 12)} a year</Text>
            </View>
            <SymbolView name="chevron.right" size={14} tintColor={c.inkMuted} />
          </Card>
        </PressableScale>
      ) : null}

      <PressableScale accessibilityRole="button" onPress={() => router.push('/fees')}>
        <Card>
          {BUCKETS.map((k) => (
            <View key={k} style={styles.row}>
              <View style={[styles.dot, { backgroundColor: c[bucketColorKey[k]] }]} />
              <Text variant="body" style={{ flex: 1 }}>{bucketLabel[k]}</Text>
              <Text variant="body" tone="inkMuted" style={{ fontVariant: ['tabular-nums'] }}>{money(b.buckets[k])}</Text>
            </View>
          ))}
          <View style={[styles.row, { justifyContent: 'center', paddingTop: space.s1 }]}>
            <Text variant="label" tone="brand">See every fee</Text>
          </View>
        </Card>
      </PressableScale>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.s6, paddingVertical: space.s6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s3, minHeight: 28 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
