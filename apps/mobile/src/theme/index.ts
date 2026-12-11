import { Platform, useColorScheme } from 'react-native';
import { colors, radius, space, type } from './tokens';

export { colors, radius, space, type };
export { maxTextScale, scaleType, useFontScale } from './text-scale';
export type Colors = { [K in keyof typeof colors.light]: string };

/** Current color set. Components take colors from here only: no raw hex. */
export function useColors(): Colors {
  return useColorScheme() === 'dark' ? colors.dark : colors.light;
}

/** SF Pro Rounded for hero figures (design system: "Figures in SF Pro Rounded"). */
export const roundedFamily = Platform.select({ ios: 'ui-rounded', default: undefined });

/** Spring configs from CLAUDE.md. */
export const springs = {
  default: { duration: 400, dampingRatio: 1 },
  sheet: { duration: 300, dampingRatio: 0.8 },
  press: { duration: 250, dampingRatio: 1 },
} as const;
