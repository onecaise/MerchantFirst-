import { Text as RNText, type TextProps } from 'react-native';
import { roundedFamily, type, useColors } from '@/theme';

type Variant = keyof typeof type;
type Tone = 'ink' | 'inkMuted' | 'brand' | 'warning' | 'onBrand';

/** All text goes through this: token type styles, Dynamic Type on, theme colors only. */
export function Text({ variant = 'body', tone = 'ink', rounded, style, ...rest }: TextProps & { variant?: Variant; tone?: Tone; rounded?: boolean }) {
  const c = useColors();
  const isFigure = variant === 'figureXl' || variant === 'figureMd';
  return (
    <RNText
      {...rest}
      style={[
        type[variant],
        { color: c[tone], fontVariant: isFigure ? ['tabular-nums'] : undefined },
        (rounded ?? isFigure) && roundedFamily ? { fontFamily: roundedFamily } : null,
        style,
      ]}
    />
  );
}
