import { StyleSheet } from 'react-native';
import { radius, space, useColors } from '@/theme';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

/** One primary (brand) button per screen. */
export function PrimaryButton({ title, onPress }: { title: string; onPress: () => void }) {
  const c = useColors();
  return (
    <PressableScale accessibilityRole="button" onPress={onPress} style={[styles.button, { backgroundColor: c.brand }]}>
      <Text variant="headline" tone="onBrand">{title}</Text>
    </PressableScale>
  );
}

export function SecondaryButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" onPress={onPress} style={styles.button}>
      <Text variant="headline" tone="brand">{title}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 50, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s4 },
});
