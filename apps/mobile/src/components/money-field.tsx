import { useState, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { dollarsInput, parseDollarsToCents } from '@/format';
import { maxTextScale, roundedFamily, scaleType, space, type, useColors } from '@/theme';
import { Text } from './text';

/** Format what's typed: digits get thousands separators; with cents, at most two decimals. */
function tidy(raw: string, allowCents: boolean): string {
  const s = raw.replace(allowCents ? /[^\d.]/g : /\D/g, '');
  const [whole = '', ...rest] = s.split('.');
  const wholeFmt = whole ? parseInt(whole, 10).toLocaleString('en-US') : '';
  if (!allowCents || rest.length === 0) return wholeFmt;
  return `${wholeFmt || '0'}.${rest.join('').slice(0, 2)}`;
}

/**
 * A large dollar amount entry. Value is integer cents; the merchant types dollars.
 * `size="hero"` uses figure-xl for screens where the amount is the hero.
 */
export function MoneyField({
  valueCents,
  onChangeCents,
  allowCents = false,
  size = 'hero',
  accessibilityLabel,
  autoFocus,
  centered = false,
  inputRef,
}: {
  valueCents: number | undefined;
  onChangeCents: (cents: number | undefined) => void;
  allowCents?: boolean;
  size?: 'hero' | 'md';
  accessibilityLabel: string;
  autoFocus?: boolean;
  /** Q4Volume.png: one centered figure with the $ inside it. */
  centered?: boolean;
  inputRef?: Ref<TextInputInstance>;
}) {
  const c = useColors();
  const [text, setText] = useState(() => {
    if (valueCents == null) return '';
    if (!allowCents || valueCents % 100 === 0) return dollarsInput(valueCents);
    return `${dollarsInput(valueCents)}.${String(valueCents % 100).padStart(2, '0')}`;
  });
  const variant = size === 'hero' ? 'figureXl' : 'figureMd';
  return (
    <View style={styles.row}>
      {centered ? null : <Text variant={variant} tone={text ? 'ink' : 'inkMuted'}>$</Text>}
      <TextInput
        ref={inputRef}
        value={centered && text ? `$${text}` : text}
        onChangeText={(t) => {
          const next = tidy(t, allowCents);
          setText(next);
          onChangeCents(parseDollarsToCents(next));
        }}
        placeholder={centered ? '$0' : '0'}
        placeholderTextColor={c.inkMuted}
        keyboardType={allowCents ? 'decimal-pad' : 'number-pad'}
        autoFocus={autoFocus}
        selectionColor={c.brand}
        accessibilityLabel={accessibilityLabel}
        maxFontSizeMultiplier={maxTextScale[variant]}
        style={[
          scaleType(type[variant], variant),
          styles.input,
          centered ? styles.centered : null,
          { color: c.ink, fontVariant: ['tabular-nums'] },
          roundedFamily ? { fontFamily: roundedFamily } : null,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s1, alignSelf: 'stretch' },
  // minWidth 0: a web <input> otherwise keeps its intrinsic width and overflows the card.
  input: { flex: 1, minWidth: 0, padding: 0, minHeight: space.rowHeight },
  centered: { textAlign: 'center' },
});
