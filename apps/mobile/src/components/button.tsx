import { StyleSheet } from 'react-native';
import { radius, space, useColors } from '@/theme';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

/** One primary (brand) button per screen. Full-width pill. */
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

/** Secondary action: a tinted pill (brand on brand-soft), as in Review.png and CantRead.png. */
export function SecondaryButton({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  const c = useColors();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, { backgroundColor: c.brandSoft }, disabled && styles.disabled]}>
      <Text variant="headline" tone="brand">{title}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: space.s12 + space.s1,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.s6,
    paddingVertical: space.s3,
  },
  /** iOS dims disabled filled buttons rather than graying them. */
  disabled: { opacity: 0.35 },
});
