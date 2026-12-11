import { Text as RNText, type TextProps } from 'react-native';
import { maxTextScale, roundedFamily, scaleType, type, useColors, type Colors } from '@/theme';

type Variant = keyof typeof type;
type Tone = keyof Colors;

/** All text goes through this: token type styles, Dynamic Type on (capped per style, as iOS does), theme colors only. */
export function Text({ variant = 'body', tone = 'ink', rounded, style, ...rest }: TextProps & { variant?: Variant; tone?: Tone; rounded?: boolean }) {
  const c = useColors();
  const isFigure = variant === 'figureXl' || variant === 'figureMd';
  return (
    <RNText
      maxFontSizeMultiplier={maxTextScale[variant]}
      {...rest}
      style={[
        scaleType(type[variant], variant),
        { color: c[tone], fontVariant: isFigure ? ['tabular-nums'] : undefined },
        (rounded ?? isFigure) && roundedFamily ? { fontFamily: roundedFamily } : null,
        style,
      ]}
    />
  );
}
