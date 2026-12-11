import { feeCheckVerdict, type FeeCheckVerdict } from '@savings/engine';
import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { PrimaryButton } from '@/components/button';
import { Card } from '@/components/card';
import { pairs } from '@/components/choice-tile';
import { bucketColorKey, FeeRing, ringHole } from '@/components/fee-ring';
import { PressableScale } from '@/components/pressable-scale';
import { Screen } from '@/components/screen';
import { ShareButton } from '@/components/share-button';
import { Text } from '@/components/text';
import { money, money0, moneyTrim, percent } from '@/format';
import { useAnalysis } from '@/state/analysis';
import { maxTextScale, space, type, useColors, useFontScale } from '@/theme';
import { feeCheckTitle } from '@/upload/months';

/** Fee type labels as the Breakdown.png cards print them. */
const CARDS = [
  { bucket: 'interchange', label: 'Interchange' },
  { bucket: 'card_brand', label: 'Card brands' },
  { bucket: 'processor_markup', label: 'Processor markup' },
  { bucket: 'junk', label: 'Junk fees' },
] as const;

const RING_STROKE = 22;
const RING_MIN = 220;
/** Rounded bold digits run about 0.62 em wide; "2.85%" is 5 characters. */
const FIGURE_EM = 0.62;

/**
 * Fee Check (Breakdown.png): statement month in the header with a share button, one plain-language verdict,
 * the fee ring as hero, the junk fee card, then the four fee types as a 2×2 grid. Details one tap deeper.
 *
 * Figures come from the shared combined statement (useAnalysis): one month as read, or two or three months
 * averaged, with the header "Average of 3 months".
 */
export default function FeeCheck() {
  const c = useColors();
  const { breakdown: b, months, monthName: month, combined, documentIds } = useAnalysis();
  const junkCount = b.junkFees.length;
  const title = feeCheckTitle(months.length, month);
  const verdict = feeCheckVerdict(b, combined.lineItems);
  const rate = percent(b.effectiveRateBps);

  // The ring and its figure are sized together: the ring grows with Dynamic Type up to the screen width, and the
  // figure takes the largest size that still fits the hole. adjustsFontSizeToFit is the safety net on iOS.
  const fontScale = useFontScale();
  const { width } = useWindowDimensions();
  const figureWanted = type.figureXl.fontSize * Math.min(fontScale, maxTextScale.figureXl);
  const oneColumn = fontScale >= 1.35;
  const ringSize = Math.min(width - space.s6 * 2, Math.max(RING_MIN, (figureWanted * FIGURE_EM * rate.length) / 0.8 + RING_STROKE * 2));
  const inner = ringHole(ringSize, RING_STROKE) * 0.8;
  const figureSize = Math.min(figureWanted, inner / (FIGURE_EM * rate.length));
  const labelSize = Math.min(type.label.fontSize * fontScale, figureSize * 0.42);

  const summary =
    months.length > 1
      ? `My average monthly card fees over ${months.length} months: ${money(b.totalFeesCents)} on ${money0(b.totalVolumeCents)} of sales, a ${rate} effective rate.`
      : `My card fees for ${month}: ${money(b.totalFeesCents)} on ${money0(b.totalVolumeCents)} of sales, a ${rate} effective rate.`;
  const drawKey = `${documentIds.join(',')}:${b.totalFeesCents}`;

  return (
    <Screen footer={<PrimaryButton title="Find ways to pay less" onPress={() => router.push('/questions/1')} />}>
      <Stack.Screen options={{ title, headerRight: () => <ShareButton message={summary} /> }} />

      <View style={styles.hero}>
        <Verdict v={verdict} />
        <FeeRing buckets={b.buckets} size={ringSize} stroke={RING_STROKE} drawKey={drawKey}>
          <Text
            variant="figureXl"
            allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.5}
            style={{ fontSize: figureSize, lineHeight: Math.round(figureSize * 1.12) }}>
            {rate}
          </Text>
          <Text
            variant="label"
            tone="inkMuted"
            allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
            style={{ fontSize: labelSize, lineHeight: Math.round(labelSize * 1.33) }}>
            effective rate
          </Text>
        </FeeRing>
        <Text tone="inkMuted" style={styles.center}>
          <Text variant="headline">{money(b.totalFeesCents)}</Text> in fees on {money0(b.totalVolumeCents)} of sales
        </Text>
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

      <View style={styles.grid}>
        {/* Two equal columns; one column at large Dynamic Type, where a figure no longer fits half the width. */}
        {(oneColumn ? CARDS.map((card) => [card] as const) : pairs(CARDS)).map((row) => (
          <View key={row[0].bucket} style={styles.gridRow}>
            {row.map((card) =>
              card ? (
                <PressableScale
                  key={card.bucket}
                  accessibilityRole="button"
                  accessibilityLabel={`${card.label}: ${money(b.buckets[card.bucket])}. See line items`}
                  onPress={() => router.push('/fees')}
                  style={styles.cell}>
                  <Card style={styles.feeCard}>
                    <View style={styles.labelRow}>
                      <View style={[styles.dot, { backgroundColor: c[bucketColorKey[card.bucket]] }]} />
                      <Text variant="label" tone="inkMuted" style={{ flexShrink: 1 }}>{card.label}</Text>
                    </View>
                    <Text variant="figureMd" tone={card.bucket === 'junk' ? 'warning' : 'ink'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                      {moneyTrim(b.buckets[card.bucket])}
                    </Text>
                  </Card>
                </PressableScale>
              ) : (
                <View key="spacer" style={styles.cell} />
              ),
            )}
          </View>
        ))}
      </View>
    </Screen>
  );
}

/** The one money fact, in a plain sentence. Junk fees lead because dropping them needs no switch. */
function Verdict({ v }: { v: FeeCheckVerdict }) {
  const est = v.estimated ? 'an estimated ' : '';
  return v.kind === 'junk' ? (
    <Text variant="headline" style={styles.center}>
      {v.estimated ? 'An estimated ' : ''}
      <Text variant="headline" tone="warning">{money0(v.yearlyCents)} a year</Text> in fees you can drop today
    </Text>
  ) : (
    <Text variant="headline" style={styles.center}>
      Your processor's markup is {est}<Text variant="headline" tone="brand">{money0(v.monthlyCents)} a month</Text>, the part you can negotiate
    </Text>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.s6, paddingTop: space.s4 },
  center: { textAlign: 'center' },
  grid: { gap: space.s3 },
  gridRow: { flexDirection: 'row', gap: space.s3 },
  /** Equal columns: flexBasis 0 + grow 1, never sized to the figure. */
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  feeCard: { flex: 1, gap: space.s1, paddingVertical: space.s4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: space.s2 },
  dot: { width: space.s2, height: space.s2, borderRadius: space.s1 },
  junkRow: { flexDirection: 'row', alignItems: 'center', gap: space.s3, paddingVertical: space.s4 },
});
