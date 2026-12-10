import { SAMPLE_EXPLANATIONS } from '@savings/engine';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/button';
import { PressableScale } from '@/components/pressable-scale';
import { Text } from '@/components/text';
import { junkFeeHelp, junkFeeHelpDefault } from '@/data/sample';
import { money, money0 } from '@/format';
import { useAnalysis } from '@/state/analysis';
import { feeByName } from '@/state/combined';
import { radius, space, useColors } from '@/theme';

/** What kind of fee it is, shown under the amount for fees that aren't junk. */
const KIND: Record<string, string> = {
  interchange: 'Interchange · set by card networks, the same at every processor',
  card_brand: 'Card brand fee · the same at every processor',
  processor_markup: 'Processor markup · negotiable',
};

const NO_EXPLANATION = "We haven't explained this fee yet. Ask your processor what it pays for.";

/**
 * Any fee, explained (JunkFee.png): a native form sheet with its one-sentence explanation and what it
 * costs a year (spec v2: "every fee named and explained"). Junk fees also get how to get it removed
 * and "Copy what to say" for the call or message to the processor.
 */
export default function FeeSheet() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { name } = useLocalSearchParams<{ name?: string }>();
  const [copied, setCopied] = useState(false);
  const fee = feeByName(useAnalysis(), name);

  if (!fee) {
    return (
      <View style={[styles.empty, { backgroundColor: c.surfaceRaised }]}>
        <Text variant="headline">This fee isn't on your statement anymore</Text>
        <PrimaryButton title="Close" onPress={() => router.back()} />
      </View>
    );
  }

  const junk = fee.bucket === 'junk';
  const help = (fee.feeType && junkFeeHelp[fee.feeType]) || junkFeeHelpDefault;
  const explanation = (fee.feeType && SAMPLE_EXPLANATIONS[fee.feeType]) || NO_EXPLANATION;
  const kind = !junk && fee.bucket ? KIND[fee.bucket] : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: c.surfaceRaised }}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Close"
        hitSlop={space.s2}
        onPress={() => router.back()}
        style={[styles.close, { backgroundColor: c.surfaceSunken }]}>
        <SymbolView name="xmark" size={14} weight="bold" tintColor={c.inkMuted} />
      </PressableScale>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.icon, { backgroundColor: junk ? c.warningSoft : c.brandSoft }]}>
          <SymbolView name={junk ? 'exclamationmark.triangle' : 'doc.text'} size={28} tintColor={junk ? c.warning : c.brand} />
        </View>
        <View style={{ gap: space.s1 }}>
          <Text variant="title" accessibilityRole="header">{fee.rawName}</Text>
          <Text variant="headline" tone={junk ? 'warning' : 'ink'}>
            {money(fee.amountCents)} a month · {money0(fee.amountCents * 12)} a year
          </Text>
          {kind ? <Text variant="label" tone="inkMuted">{kind}</Text> : null}
        </View>
        <Text tone="inkMuted">{explanation}</Text>

        {junk ? (
          <View style={{ gap: space.s3 }}>
            <Text variant="headline">How to get it removed</Text>
            {help.steps.map((step, i) => (
              <View key={step} style={styles.step}>
                <View style={[styles.num, { backgroundColor: c.brandSoft }]}>
                  <Text variant="label" tone="brand" style={styles.numText}>{i + 1}</Text>
                </View>
                <Text style={{ flex: 1 }}>{step}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.s4) }]}>
        {junk ? (
          <PrimaryButton
            title={copied ? 'Copied' : 'Copy what to say'}
            onPress={async () => {
              await Clipboard.setStringAsync(help.script);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              setCopied(true);
            }}
          />
        ) : (
          <PrimaryButton title="Done" onPress={() => router.back()} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  close: {
    position: 'absolute',
    top: space.s4,
    right: space.s4,
    zIndex: 1,
    width: space.s8,
    height: space.s8,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { paddingHorizontal: space.s6, paddingTop: space.s12, paddingBottom: space.s8, gap: space.s6 },
  icon: { width: space.s12 + space.s6, height: space.s12 + space.s6, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s3 },
  num: { width: space.s6 + space.s1, height: space.s6 + space.s1, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  numText: { fontWeight: '600' },
  footer: { paddingHorizontal: space.s4, paddingTop: space.s3 },
  empty: { flex: 1, padding: space.s6, gap: space.s6, justifyContent: 'center' },
});
