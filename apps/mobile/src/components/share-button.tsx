import { SymbolView } from 'expo-symbols';
import { Share } from 'react-native';
import { space, useColors } from '@/theme';
import { PressableScale } from './pressable-scale';

/** Header share button (Breakdown.png, Savings.png). Opens the system share sheet with a plain-text summary. */
export function ShareButton({ message }: { message: string }) {
  const c = useColors();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel="Share"
      onPress={() => Share.share({ message })}
      style={{ minWidth: space.rowHeight, minHeight: space.rowHeight, alignItems: 'center', justifyContent: 'center' }}>
      <SymbolView name="square.and.arrow.up" size={22} tintColor={c.brand} />
    </PressableScale>
  );
}
