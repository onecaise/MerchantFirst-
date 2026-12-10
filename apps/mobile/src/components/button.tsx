import { StyleSheet } from 'react-native';
import { radius, space, useColors } from '@/theme';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

/** One primary (brand) button per screen. */
export function PrimaryButton({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  const c = useColors();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, { backgroundColor: c.brand }, disabled && styles.disabled]}>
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
  /** iOS dims disabled filled buttons rather than graying them. */
  disabled: { opacity: 0.35 },
});
