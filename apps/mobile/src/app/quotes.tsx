import { Host as UniversalHost, Picker as UniversalPicker } from '@expo/ui';
import { Host, Picker, Text as SwiftText } from '@expo/ui/swift-ui';
import { pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';
import { compareQuotes, compareQuotesEtfUnknown, type QuoteComparison, type QuoteResult } from '@savings/engine';
import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { PressableScale } from '@/components/pressable-scale';
import { Screen } from '@/components/screen';
import { ShareButton } from '@/components/share-button';
import { Text } from '@/components/text';
import { fundingLabel, sampleQuotes, sampleStatement, sampleStatementInfo } from '@/data/sample';
import { money0, moneyRange } from '@/format';
import { earlyTerminationInput, useQuestions } from '@/state/questions';
import { radius, space, useColors } from '@/theme';

type FeeView = 'without' | 'with';

/**
 * Processing quotes in the Savings.png style: the top-ranked quote as the green hero card, the
 * others under "Also saves money", then staying and renegotiating. Content is spec v2: real
 * partner quotes ranked by the engine on 12-month net savings; Tap Swipe labeled, never boosted.
 * The early termination fee from question 7 counts as a switching cost; "Not sure" shows both ways.
 */
export default function Quotes() {
  const c = useColors();
  const { answers } = useQuestions();
  const etf = earlyTerminationInput(answers);
  const [feeView, setFeeView] = useState<FeeView>('without');
  const [connectNote, setConnectNote] = useState(false);

  let result: QuoteResult;
  let unsure: { assumedFeeCents: number } | null = null;
  if (etf === 'unknown') {
    const both = compareQuotesEtfUnknown([sampleStatement], sampleQuotes);
    result = feeView === 'with' ? both.withFee : both.withoutFee;
    unsure = { assumedFeeCents: both.assumedFeeCents };
  } else {
    result = compareQuotes([sampleStatement], { earlyTerminationFeeCents: etf }, sampleQuotes);
  }

  const [best, ...others] = result.ranked;
  const quoteById = new Map(sampleQuotes.map((q) => [q.id, q]));
  const renegotiateYearly = result.renegotiate.monthlyCents * 12;
  const junkCount = result.renegotiate.junkFees.length;
  const shareText = best
    ? `${best.partnerName} could save my business ${moneyRange(best.net12MonthSavingsCents)} in the first year, based on my ${sampleStatementInfo.month} card statement.`
    : `None of my processing quotes beat my current pricing.`;

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: best ? 'Your best option' : 'Your quotes',
          headerRight: () => <ShareButton message={shareText} />,
        }}
      />

      {unsure ? (
        <View style={{ gap: space.s2 }}>
          <Text variant="label" tone="inkMuted">You weren't sure about a fee to leave, so here are your results both ways.</Text>
          <FeeToggle value={feeView} onChange={setFeeView} withLabel={`${money0(unsure.assumedFeeCents)} fee`} />
        </View>
      ) : null}

      {best ? (
        <View style={{ gap: space.s3 }}>
          <BestCard q={best} contractMonths={quoteById.get(best.quoteId)?.contractMonths ?? 0} onConnect={() => setConnectNote(true)} />
          {connectNote ? (
            <Text variant="caption" tone="inkMuted" style={styles.centerText}>
              Connecting turns on when real partner quotes arrive. These are sample quotes.
            </Text>
          ) : null}
        </View>
      ) : (
        <View style={[styles.empty, { backgroundColor: c.surfaceRaised }]}>
          <Text variant="headline">No quote beat your current pricing</Text>
          <Text tone="inkMuted">You're on a fair deal. Dropping your junk fees is the best next step.</Text>
        </View>
      )}

      {others.length || renegotiateYearly > 0 ? (
        <View style={{ gap: space.s3 }}>
          <Text variant="figureMd" rounded={false} style={{ paddingTop: space.s2 }}>{best ? 'Also saves money' : 'What you can do'}</Text>
          {others.map((q) => (
            <OptionRow
              key={q.quoteId}
              title={q.partnerName}
              detail={q.isAffiliated ? 'Our company · same ranking math' : fundingText(quoteById.get(q.quoteId)?.fundingSpeed)}
              amount={`${moneyRange(q.net12MonthSavingsCents)}/yr`}
            />
          ))}
          {renegotiateYearly > 0 ? (
            <OptionRow
              title="Stay and renegotiate"
              detail={`Drop ${junkCount} junk ${junkCount === 1 ? 'fee' : 'fees'}`}
              amount={`${money0(renegotiateYearly)}/yr`}
              onPress={() => router.push('/fees')}
            />
          ) : null}
        </View>
      ) : null}

      {result.notBetter.length ? (
        <View style={{ gap: space.s1 }}>
          <Text variant="label" tone="inkMuted">Didn't beat your current pricing</Text>
          <Text variant="label">{result.notBetter.map((q) => q.partnerName).join(', ')}</Text>
        </View>
      ) : null}

      <Text variant="caption" tone="inkMuted" style={styles.centerText}>
        Sample quotes for preview. Estimates from your {sampleStatementInfo.month} statement, ranked only by what you'd keep in the first
        12 months after any cost to switch. Tap Swipe runs this app and is ranked the same way. We may earn a referral fee; it never
        changes the ranking.
      </Text>
    </Screen>
  );
}

const fundingText = (speed?: string) => (speed ? fundingLabel[speed] ?? speed : 'Processing quote');

/** The top-ranked quote as the full brand card (Savings.png). The one brand moment on the screen. */
function BestCard({ q, contractMonths, onConnect }: { q: QuoteComparison; contractMonths: number; onConnect: () => void }) {
  const c = useColors();
  return (
    <View style={[styles.hero, { backgroundColor: c.brand }]}>
      <Decoration />
      <View style={{ gap: 2 }}>
        <Text variant="headline" tone="onBrand">{q.partnerName}</Text>
        {q.isAffiliated ? <Text variant="caption" tone="onBrand">Our company · same ranking math</Text> : null}
      </View>
      <View>
        <Text variant="figureXl" tone="onBrand" adjustsFontSizeToFit numberOfLines={1}>
          {moneyRange(q.net12MonthSavingsCents)}
        </Text>
        <Text tone="onBrand">saved in the first year{q.mayNotSave ? ', or possibly less' : ''}</Text>
      </View>
      <View style={[styles.divider, { backgroundColor: c.onBrand }]} />
      <View style={styles.facts}>
        <Fact label="New cost" value={`${moneyRange(q.projectedMonthlyCostCents)}/mo`} />
        <Fact label="To switch" value={money0(q.switchingCostCents)} />
        <Fact label="Contract" value={contractMonths ? `${contractMonths} months` : 'None'} />
      </View>
      <PressableScale accessibilityRole="button" onPress={onConnect} style={[styles.connect, { backgroundColor: c.onBrand }]}>
        <Text variant="headline" tone="brand">Connect with {q.partnerName}</Text>
      </PressableScale>
    </View>
  );
}

/** Soft stacked bars in the hero's top-right corner, as in Savings.png. Decorative. */
function Decoration() {
  const c = useColors();
  const widths = [space.s12 * 6, space.s12 * 4, space.s12 * 3, space.s12 * 2];
  return (
    <View style={styles.decoration} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {widths.map((w) => (
        <View key={w} style={[styles.decoBar, { width: w, backgroundColor: c.onBrand }]} />
      ))}
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2, flexShrink: 1 }}>
      <Text variant="label" tone="onBrand">{label}</Text>
      <Text variant="headline" tone="onBrand">{value}</Text>
    </View>
  );
}

function OptionRow({ title, detail, amount, onPress }: { title: string; detail: string; amount: string; onPress?: () => void }) {
  const c = useColors();
  const inner = (
    <>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="headline">{title}</Text>
        <Text variant="label" tone="inkMuted">{detail}</Text>
      </View>
      <Text variant="headline" tone="brand" style={{ fontVariant: ['tabular-nums'] }}>{amount}</Text>
      {onPress ? <SymbolView name="chevron.right" size={14} weight="semibold" tintColor={c.inkMuted} /> : null}
    </>
  );
  const style = [styles.option, { backgroundColor: c.surfaceRaised }];
  return onPress ? (
    <PressableScale accessibilityRole="button" onPress={onPress} style={style}>{inner}</PressableScale>
  ) : (
    <View accessible style={style}>{inner}</View>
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

const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: space.s6, gap: space.s4, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, opacity: 0.4 },
  facts: { flexDirection: 'row', gap: space.s6, flexWrap: 'wrap' },
  connect: { minHeight: space.s12 + space.s1, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s4 },
  decoration: { position: 'absolute', top: space.s3, right: -space.s4, alignItems: 'flex-end', gap: space.s3 },
  decoBar: { height: space.s4, borderRadius: radius.full, opacity: 0.15 },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.s3, padding: space.s4, minHeight: space.s12 + space.s6, borderRadius: radius.lg },
  empty: { borderRadius: radius.lg, padding: space.s6, gap: space.s2 },
  centerText: { textAlign: 'center' },
});
