import { Host as UniversalHost, Picker as UniversalPicker } from '@expo/ui';
import { Host, Picker, Text as SwiftText } from '@expo/ui/swift-ui';
import { pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';
import { compareQuotes, compareQuotesEtfUnknown, type QuoteComparison, type QuoteResult } from '@savings/engine';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { fundingLabel, sampleQuotes, sampleStatement } from '@/data/sample';
import { money0, moneyRange } from '@/format';
import { earlyTerminationInput, useQuestions } from '@/state/questions';
import { radius, space, useColors } from '@/theme';

type FeeView = 'without' | 'with';

/**
 * Processing quotes, ranked by the engine. Hero = the best 12-month saving.
 * The early termination fee from question 7 counts as a switching cost; "Not sure" shows both ways.
 * Sample data until partners quote through the portal.
 */
export default function Quotes() {
  const c = useColors();
  const { answers } = useQuestions();
  const etf = earlyTerminationInput(answers);
  const [feeView, setFeeView] = useState<FeeView>('without');

  let result: QuoteResult;
  let unsure: { assumedFeeCents: number } | null = null;
  if (etf === 'unknown') {
    const both = compareQuotesEtfUnknown([sampleStatement], sampleQuotes);
    result = feeView === 'with' ? both.withFee : both.withoutFee;
    unsure = { assumedFeeCents: both.assumedFeeCents };
  } else {
    result = compareQuotes([sampleStatement], { earlyTerminationFeeCents: etf }, sampleQuotes);
  }

  const best = result.ranked[0];
  const quoteById = new Map(sampleQuotes.map((q) => [q.id, q]));
  return (
    <Screen>
      <View style={[styles.sample, { backgroundColor: c.surfaceRaised }]}>
        <Text variant="caption" tone="inkMuted">Sample quotes for preview. Real quotes arrive within 3 business days.</Text>
      </View>

      {unsure ? (
        <View style={{ gap: space.s2 }}>
          <Text variant="label" tone="inkMuted">
            You weren't sure if your contract has a fee to leave, so here are your results both ways.
          </Text>
          <FeeToggle value={feeView} onChange={setFeeView} withLabel={`${money0(unsure.assumedFeeCents)} fee`} />
        </View>
      ) : null}

      {best ? (
        <View style={[styles.hero, { backgroundColor: c.brand }]}>
          <Text variant="label" tone="onBrand">Best quote could save you</Text>
          <Text variant="figureXl" tone="onBrand">{moneyRange(best.net12MonthSavingsCents)}</Text>
          <Text variant="label" tone="onBrand">in the first 12 months, after switching costs</Text>
        </View>
      ) : (
        <Card>
          <Text variant="headline">No quote beat your current pricing</Text>
          <Text tone="inkMuted">You're on a fair deal. Ask your processor to drop {money0(result.renegotiate.monthlyCents * 12)} a year in junk fees.</Text>
        </Card>
      )}

      <View style={{ gap: space.s3 }}>
        {result.ranked.map((q) => <QuoteCard key={q.quoteId} q={q} funding={quoteById.get(q.quoteId)?.fundingSpeed} />)}
      </View>

      {result.notBetter.length ? (
        <View style={{ gap: space.s2 }}>
          <Text variant="headline">Didn't beat your current pricing</Text>
          {result.notBetter.map((q) => (
            <Text key={q.quoteId} variant="label" tone="inkMuted">{q.partnerName}</Text>
          ))}
        </View>
      ) : null}

      <View style={styles.method}>
        <SymbolView name="info.circle" size={14} tintColor={c.inkMuted} />
        <Text variant="caption" tone="inkMuted" style={{ flex: 1 }}>
          Ranked only by what you'd save in 12 months on your real sales, after setup, equipment and any fee to leave your current processor. Tap Swipe runs this app and is ranked the same way.
        </Text>
      </View>
    </Screen>
  );
}

/** Native segmented control on iOS (design system: segmented control for 2–4 short options). */
function FeeToggle({ value, onChange, withLabel }: { value: FeeView; onChange: (v: FeeView) => void; withLabel: string }) {
  if (Platform.OS === 'ios') {
    return (
      <Host matchContents={{ vertical: true }} style={{ alignSelf: 'stretch' }}>
        <Picker<FeeView> selection={value} onSelectionChange={onChange} modifiers={[pickerStyle('segmented')]}>
          <SwiftText modifiers={[tag('without')]}>No fee to leave</SwiftText>
          <SwiftText modifiers={[tag('with')]}>{withLabel}</SwiftText>
        </Picker>
      </Host>
    );
  }
  return (
    <UniversalHost matchContents={{ vertical: true }} style={{ alignSelf: 'stretch' }}>
      <UniversalPicker<FeeView> selectedValue={value} onValueChange={onChange} accessibilityLabel="Fee to leave your current processor">
        <UniversalPicker.Item label="No fee to leave" value="without" />
        <UniversalPicker.Item label={withLabel} value="with" />
      </UniversalPicker>
    </UniversalHost>
  );
}

function QuoteCard({ q, funding }: { q: QuoteComparison; funding?: string }) {
  const c = useColors();
  return (
    <Card>
      <View style={styles.row}>
        <Text variant="caption" tone="inkMuted" style={{ width: 20 }}>{q.rank}</Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="headline">{q.partnerName}</Text>
          {q.isAffiliated ? <Text variant="caption" tone="inkMuted">Offered by Tap Swipe, which runs this app</Text> : null}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text variant="figureMd" tone="brand">{moneyRange(q.net12MonthSavingsCents)}</Text>
          <Text variant="caption" tone="inkMuted">first 12 months</Text>
        </View>
      </View>
      <View style={[styles.facts, { borderTopColor: c.line }]}>
        <Fact label="Monthly" value={`${moneyRange(q.monthlySavingsCents)} less`} />
        <Fact label="To switch" value={q.switchingCostCents ? money0(q.switchingCostCents) : 'Free'} />
        <Fact label="Funding" value={funding ? fundingLabel[funding]?.replace(' funding', '') ?? funding : '—'} />
      </View>
    </Card>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text variant="caption" tone="inkMuted">{label}</Text>
      <Text variant="label">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sample: { borderRadius: radius.sm, padding: space.s3 },
  hero: { borderRadius: radius.lg, padding: space.s6, gap: space.s1, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s3 },
  facts: { flexDirection: 'row', gap: space.s3, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.s3 },
  method: { flexDirection: 'row', gap: space.s2, alignItems: 'flex-start' },
});
