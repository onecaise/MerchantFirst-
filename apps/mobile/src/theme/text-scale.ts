import { Platform, useWindowDimensions } from 'react-native';

/**
 * Larger Text preview for the web build. Browsers don't scale React Native text the way iOS Dynamic Type does,
 * so in development `?textScale=3.1` (iOS's largest accessibility size is about 3.1× body) scales every token
 * style instead. It sticks for the browser tab. Native apps ignore it and use the system setting.
 */
function readWebScale(): number {
  if (Platform.OS !== 'web' || !__DEV__ || typeof window === 'undefined') return 1;
  const fromUrl = Number(new URLSearchParams(window.location.search).get('textScale'));
  if (fromUrl > 0) window.sessionStorage.setItem('textScale', String(fromUrl));
  return Number(window.sessionStorage.getItem('textScale')) || 1;
}

export const webTextScale = readWebScale();

/** The text size multiplier: Dynamic Type on native, the preview scale on web. */
export function useFontScale(): number {
  const { fontScale } = useWindowDimensions();
  return Platform.OS === 'web' ? webTextScale : fontScale;
}

/**
 * How far each type style may grow, as iOS's own text styles do at the largest accessibility size: body text
 * about 3.1× (17 → 53pt), but Large Title only to 60pt (1.76×). Passed as maxFontSizeMultiplier on native.
 */
export const maxTextScale = {
  title: 1.76,
  figureXl: 1.76,
  figureMd: 2.4,
  headline: 3.1,
  body: 3.1,
  label: 3.1,
  caption: 3.1,
} as const;

/** Applies the web preview scale to a token type style, within its cap. Identity on native, where the OS scales text. */
export function scaleType<T extends { fontSize: number; lineHeight: number }>(style: T, variant?: keyof typeof maxTextScale): T {
  if (webTextScale === 1) return style;
  const k = Math.min(webTextScale, variant ? maxTextScale[variant] : webTextScale);
  return { ...style, fontSize: style.fontSize * k, lineHeight: style.lineHeight * k };
}
