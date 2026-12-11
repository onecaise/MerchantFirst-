import { StyleSheet } from 'react-native';
import { radius, space, useColors } from '@/theme';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

/** One primary (brand) button per screen. Full-width pill. Disabled = grey fill and grey text, never a dimmed green. */
export function PrimaryButton({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  const c = useColors();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, { backgroundColor: disabled ? c.controlDisabled : c.brand }]}>
      <Text variant="headline" tone={disabled ? 'onControlDisabled' : 'onBrand'} style={styles.title}>{title}</Text>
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
      style={[styles.button, { backgroundColor: disabled ? c.controlDisabled : c.brandSoft }]}>
      <Text variant="headline" tone={disabled ? 'onControlDisabled' : 'brand'} style={styles.title}>{title}</Text>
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
  title: { textAlign: 'center' },
});
