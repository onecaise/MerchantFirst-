import { Host as UniversalHost, Picker as UniversalPicker } from '@expo/ui';
import { Host, Picker, Text as SwiftText } from '@expo/ui/swift-ui';
import { pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';
import type { QuoteComparison, QuoteResult } from '@savings/engine';
import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useCountUp } from '@/components/count-up';
import { PressableScale } from '@/components/pressable-scale';
import { Segmented } from '@/components/segmented';
import { Screen } from '@/components/screen';
import { ShareButton } from '@/components/share-button';
import { Text } from '@/components/text';
import { fundingLabel, sampleQuotes } from '@/data/sample';
import { money0, moneyRange } from '@/format';
import { useAnalysis } from '@/state/analysis';
import { analysisSource, quotesFor } from '@/state/combined';
import { earlyTerminationInput, useQuestions } from '@/state/questions';
import { maxTextScale, radius, space, type, useColors, useFontScale } from '@/theme';

/** Rounded bold digits run about 0.62 em wide. */
const FIGURE_EM = 0.62;

type FeeView = 'without' | 'with';

/**
 * Processing quotes in the Savings.png style: the top-ranked quote as the green hero card, the
 * others under "Also saves money", then staying and renegotiating. Content is spec v2: real
 * partner quotes ranked by the engine on 12-month net savings; Tap Swipe labeled, never boosted.
 * The early termination fee from question 7 counts as a switching cost; "Not sure" shows both ways.
 */
export default function Quotes() {
  const c = useColors();
  const analysis = useAnalysis();
  const { answers } = useQuestions();
  const etf = earlyTerminationInput(answers);
  const [feeView, setFeeView] = useState<FeeView>('without');
  const [connectNote, setConnectNote] = useState(false);

  // Every month goes to the engine, which averages them: the same combined statement as Fee Check.
  const quotes = quotesFor(analysis, etf, sampleQuotes);
  const result: QuoteResult = feeView === 'with' && quotes.withFee ? quotes.withFee : quotes.result;
  const unsure = quotes.assumedFeeCents != null ? { assumedFeeCents: quotes.assumedFeeCents } : null;
  const source = analysisSource(analysis);

  const [best, ...others] = result.ranked;
  const quoteById = new Map(sampleQuotes.map((q) => [q.id, q]));
  const renegotiateYearly = result.renegotiate.monthlyCents * 12;
  const junkCount = result.renegotiate.junkFees.length;
  const shareText = best
    ? `${best.partnerName} could save my business ${moneyRange(best.net12MonthSavingsCents)} in the first year, based on ${analysisSource(analysis, 'my')}.`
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
        Sample quotes for preview. Estimates from {source}, ranked only by what you'd keep in the first
        12 months after any cost to switch. Tap Swipe runs this app and is ranked the same way. We may earn a referral fee; it never
        changes the ranking.
      </Text>
    </Screen>
  );
}

const fundingText = (speed?: string) => (speed ? fundingLabel[speed] ?? speed : 'Processing quote');

/**
 * The top-ranked quote as the hero card (Savings.png). The one brand moment on the screen: full brand green in
 * light; in dark a green-tinted surface with the figure in brand green, so it doesn't glare.
 */
function BestCard({ q, contractMonths, onConnect }: { q: QuoteComparison; contractMonths: number; onConnect: () => void }) {
  const c = useColors();
  const reduceMotion = useReducedMotion();
  const { value, first } = useCountUp(q.net12MonthSavingsCents, `savings:${q.quoteId}:${q.net12MonthSavingsCents.low}:${q.net12MonthSavingsCents.high}`);
  const finalFigure = moneyRange(q.net12MonthSavingsCents);
  // The figure takes the largest size (up to Dynamic Type's) whose final value fits the card on one line;
  // adjustsFontSizeToFit is the safety net on iOS (the web build has no equivalent).
  const fontScale = useFontScale();
  const { width } = useWindowDimensions();
  const figureRoom = width - space.s6 * 4;
  const figureSize = Math.min(type.figureXl.fontSize * Math.min(fontScale, maxTextScale.figureXl), figureRoom / (FIGURE_EM * finalFigure.length));
  return (
    <View style={[styles.hero, { backgroundColor: c.hero }]}>
      {/* The stripes have their own space at the right edge of the name row: never behind text. */}
      <View style={styles.heroTop}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="headline" tone="onHero">{q.partnerName}</Text>
          {q.isAffiliated ? <Text variant="caption" tone="onHero">Our company · same ranking math</Text> : null}
        </View>
        <Decoration />
      </View>
      <Animated.View entering={first && reduceMotion ? FadeIn.duration(250) : undefined}>
        <Text
          variant="figureXl"
          tone="heroFigure"
          adjustsFontSizeToFit
          numberOfLines={1}
          allowFontScaling={false}
          style={{ fontSize: figureSize, lineHeight: Math.round(figureSize * 1.12) }}
          accessibilityLabel={finalFigure}>
          {moneyRange(value)}
        </Text>
        <Text tone="onHero">saved in the first year{q.mayNotSave ? ', or possibly less' : ''}</Text>
      </Animated.View>
      <View style={[styles.divider, { backgroundColor: c.onHero }]} />
      <View style={styles.facts}>
        <Fact label="New cost" value={`${moneyRange(q.projectedMonthlyCostCents)}/mo`} />
        <Fact label="To switch" value={money0(q.switchingCostCents)} />
        <Fact label="Contract" value={contractMonths ? `${contractMonths} months` : 'None'} />
      </View>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Connect with ${q.partnerName}`}
        onPress={onConnect}
        style={[styles.connect, { backgroundColor: c.heroAction }]}>
        <Text variant="headline" tone="onHeroAction" numberOfLines={1}>Connect</Text>
      </PressableScale>
    </View>
  );
}

/** Soft stacked bars at the hero's right edge, as in Savings.png. Decorative; takes its own layout space. */
function Decoration() {
  const c = useColors();
  const widths = [space.s12 + space.s8, space.s12 + space.s2, space.s8];
  return (
    <View style={styles.decoration} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {widths.map((w) => (
        <View key={w} style={[styles.decoBar, { width: w, backgroundColor: c.onHero }]} />
      ))}
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2, flexShrink: 1 }}>
      <Text variant="label" tone="onHero">{label}</Text>
      <Text variant="headline" tone="onHero">{value}</Text>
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

/** "No fee to leave" or the assumed fee, for a merchant who wasn't sure (native segmented control on iOS). */
function FeeToggle({ value, onChange, withLabel }: { value: FeeView; onChange: (v: FeeView) => void; withLabel: string }) {
  return (
    <Segmented<FeeView>
      value={value}
      onChange={onChange}
      accessibilityLabel="Fee to leave your current processor"
      options={[
        { value: 'without', label: 'No fee to leave' },
        { value: 'with', label: withLabel },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: space.s6, gap: space.s4, overflow: 'hidden' },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s4 },
  divider: { height: StyleSheet.hairlineWidth, opacity: 0.4 },
  facts: { flexDirection: 'row', gap: space.s6, flexWrap: 'wrap' },
  connect: { minHeight: space.s12 + space.s1, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s4 },
  // In the name row's layout (never behind text), bleeding past the card's right padding; the card clips it.
  decoration: { alignItems: 'flex-end', gap: space.s1, marginRight: -space.s6 - space.s4 },
  decoBar: { height: space.s3, borderRadius: radius.full, opacity: 0.15 },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.s3, padding: space.s4, minHeight: space.s12 + space.s6, borderRadius: radius.lg },
  empty: { borderRadius: radius.lg, padding: space.s6, gap: space.s2 },
  centerText: { textAlign: 'center' },
});
