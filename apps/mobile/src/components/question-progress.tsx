import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';
import { radius, space, useColors } from '@/theme';
import { Text } from './text';

/** "2 of 7" plus a thin progress bar, under the header of each question screen. */
export function QuestionProgress({ step, total }: { step: number; total: number }) {
  const c = useColors();
  return (
    <View
      style={{ gap: space.s2 }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Question ${step} of ${total}`}
      accessibilityValue={{ min: 0, max: total, now: step }}>
      <Text variant="caption" tone="inkMuted">{step} of {total}</Text>
      <View style={[styles.track, { backgroundColor: c.line }]}>
        <View style={[styles.fill, { backgroundColor: c.brand, width: `${(step / total) * 100}%` }]} />
      </View>
    </View>
  );
}

/** Small caption marking an answer that was read from the merchant's statement. */
export function FromStatement() {
  const c = useColors();
  return (
    <View style={styles.from}>
      <SymbolView name="doc.text" size={13} tintColor={c.inkMuted} />
      <Text variant="caption" tone="inkMuted">From your statement</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: space.s1, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
  from: { flexDirection: 'row', alignItems: 'center', gap: space.s1 },
});
