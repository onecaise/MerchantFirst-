import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';
import { space, useColors } from '@/theme';
import type { ActionMenuProps, MenuAction } from './action-menu.types';
import { PressableScale } from './pressable-scale';

/**
 * Android and web: the same actions as icon buttons. (iOS uses a native menu: action-menu.ios.tsx. The SwiftUI
 * module can't even be imported on web, so the split is by file, not Platform.OS.)
 */
export function ActionMenu({ title, actions, onRemove }: ActionMenuProps) {
  const c = useColors();
  const all: MenuAction[] = [...actions, { key: 'remove', label: 'Remove', icon: 'trash', run: onRemove }];
  return (
    <View style={styles.row}>
      {all.map((a) => (
        <PressableScale key={a.key} accessibilityRole="button" accessibilityLabel={`${a.label}, ${title}`} onPress={a.run} style={styles.button}>
          <SymbolView name={a.icon} size={18} tintColor={a.key === 'remove' ? c.inkMuted : c.brand} />
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  button: { minWidth: space.rowHeight, minHeight: space.rowHeight, alignItems: 'center', justifyContent: 'center' },
});
