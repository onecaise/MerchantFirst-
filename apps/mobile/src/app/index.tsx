import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/button';
import { ChoiceGrid, type Choice } from '@/components/choice-tile';
import { Text } from '@/components/text';
import { radius, space, useColors } from '@/theme';

type Kind = 'established' | 'new';

const KINDS: Choice<Kind>[] = [
  { value: 'established', label: 'I take cards now', icon: 'creditcard' },
  { value: 'new', label: "I'm just opening", icon: 'house' },
];

/** Welcome (Main.png): full-bleed brand-soft hero with the statement illustration, one question, one action. */
export default function Welcome() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<Kind>('established');
  return (
    <View style={{ flex: 1, backgroundColor: c.surfaceSunken }}>
      <ScrollView contentContainerStyle={{ paddingBottom: space.s8 }} contentInsetAdjustmentBehavior="never">
        <View style={[styles.band, { backgroundColor: c.brandSoft, paddingTop: insets.top + space.s12 }]}>
          <StatementIllustration />
        </View>
        <View style={styles.body}>
          <View style={{ gap: space.s2 }}>
            <Text variant="title" accessibilityRole="header" style={styles.center}>Stop overpaying to take cards</Text>
            <Text tone="inkMuted" style={styles.center}>See every fee in plain words.</Text>
          </View>
          <ChoiceGrid height="short" choices={KINDS} selected={[kind]} onToggle={setKind} />
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.s4, paddingTop: space.s3, paddingBottom: Math.max(insets.bottom, space.s4) }}>
        <PrimaryButton title="Continue" onPress={() => router.push({ pathname: '/upload', params: { kind } })} />
      </View>
    </View>
  );
}

/** A statement whose lines are the four fee colors, ending in a green "fixed" line. Decorative. */
function StatementIllustration() {
  const c = useColors();
  const bar = (color: string, width: `${number}%`) => <View style={[styles.bar, { backgroundColor: color, width }]} />;
  return (
    <View style={[styles.sheet, { backgroundColor: c.surfaceRaised }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.bar, styles.thin, { backgroundColor: c.line, width: '45%' }]} />
      {bar(c.feeInterchange, '100%')}
      {bar(c.feeMarkup, '75%')}
      {bar(c.feeJunk, '45%')}
      <View style={[styles.done, { backgroundColor: c.brand }]}>
        <SymbolView name="checkmark" size={16} weight="bold" tintColor={c.onBrand} />
        <View style={[styles.bar, styles.thin, { flex: 1, backgroundColor: c.onBrand, opacity: 0.7 }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { alignItems: 'center', paddingBottom: space.s12 },
  sheet: { width: space.s12 * 4 - space.s4, borderRadius: radius.lg, padding: space.s6, gap: space.s3 },
  bar: { height: space.s3, borderRadius: radius.full },
  thin: { height: space.s2 },
  done: { flexDirection: 'row', alignItems: 'center', gap: space.s2, borderRadius: radius.full, paddingHorizontal: space.s3, paddingVertical: space.s2, width: '75%' },
  body: { paddingHorizontal: space.s6, paddingTop: space.s8, gap: space.s8 },
  center: { textAlign: 'center' },
});
