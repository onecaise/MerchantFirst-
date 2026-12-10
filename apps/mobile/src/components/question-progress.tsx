import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';
import { radius, space, useColors } from '@/theme';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

/**
 * Header row for the question steps (Q1Type.png): back chevron, progress bar, "1/7".
 * The native header is hidden on these screens; the native swipe-back gesture still works.
 */
export function StepHeader({ step, total }: { step: number; total: number }) {
  const c = useColors();
  return (
    <View style={styles.header}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={space.s2}
        onPress={() => router.back()}
        style={styles.back}>
        <SymbolView name="chevron.left" size={22} weight="semibold" tintColor={c.brand} />
      </PressableScale>
      <View
        style={[styles.track, { backgroundColor: c.line }]}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`Question ${step} of ${total}`}
        accessibilityValue={{ min: 0, max: total, now: step }}>
        <View style={[styles.fill, { backgroundColor: c.brand, width: `${(step / total) * 100}%` }]} />
      </View>
      <Text variant="label" tone="inkMuted" style={{ fontVariant: ['tabular-nums'] }} importantForAccessibility="no" accessibilityElementsHidden>
        {step}/{total}
      </Text>
    </View>
  );
}

/**
 * Marks an answer read from the merchant's statement.
 * `plain` (Q1Type.png): sparkle + muted caption, centered. `pill` (Q4Volume.png): brand text on brand-soft.
 */
export function FromStatement({ text = 'Filled in from your statement', look = 'plain' }: { text?: string; look?: 'plain' | 'pill' }) {
  const c = useColors();
  const pill = look === 'pill';
  return (
    <View style={[styles.from, pill && [styles.pill, { backgroundColor: c.brandSoft }]]}>
      <SymbolView name="sparkle" size={14} tintColor={c.brand} />
      <Text variant="label" tone={pill ? 'brand' : 'inkMuted'} style={pill ? styles.pillText : undefined}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s4, minHeight: space.rowHeight },
  back: { minWidth: space.rowHeight, minHeight: space.rowHeight, alignItems: 'flex-start', justifyContent: 'center', paddingLeft: space.s2 },
  track: { flex: 1, height: space.s1, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
  from: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s2, alignSelf: 'center' },
  pill: { borderRadius: radius.full, paddingHorizontal: space.s4, paddingVertical: space.s2 },
  pillText: { fontWeight: '600' },
});
