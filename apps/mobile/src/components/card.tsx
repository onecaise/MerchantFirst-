import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { radius, space, useColors } from '@/theme';

/** Rounded card on the sunken background (radius-lg, as in the approved mockups). No border, no shadow. */
export function Card({ children, style, tint }: { children: ReactNode; style?: StyleProp<ViewStyle>; tint?: 'brand' | 'warning' }) {
  const c = useColors();
  const bg = tint === 'brand' ? c.brandSoft : tint === 'warning' ? c.warningSoft : c.surfaceRaised;
  return <View style={[{ backgroundColor: bg, borderRadius: radius.lg, padding: space.s4, gap: space.s3 }, style]}>{children}</View>;
}
