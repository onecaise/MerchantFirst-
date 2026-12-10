import type { ReactNode } from 'react';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';
import { radius, space, useColors } from '@/theme';
import { Screen } from './screen';
import { Text } from './text';

/**
 * A full-screen state (Review.png, CantRead.png): a large tinted circle with one symbol, a centered
 * title and explanation, optional extra content, and the actions pinned at the bottom.
 */
export function StatusScreen({
  icon,
  tint,
  title,
  body,
  children,
  actions,
}: {
  icon: SymbolViewProps['name'];
  tint: 'brand' | 'warning';
  title: string;
  body: string;
  children?: ReactNode;
  actions: ReactNode;
}) {
  const c = useColors();
  return (
    <Screen footer={actions}>
      <View style={styles.hero}>
        <View style={[styles.circle, { backgroundColor: tint === 'brand' ? c.brandSoft : c.warningSoft }]}>
          <SymbolView name={icon} size={48} tintColor={tint === 'brand' ? c.brand : c.warning} />
        </View>
        <View style={{ gap: space.s3 }}>
          <Text variant="title" accessibilityRole="header" style={styles.center}>{title}</Text>
          <Text tone="inkMuted" style={styles.center}>{body}</Text>
        </View>
      </View>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.s8, paddingTop: space.s12, paddingHorizontal: space.s2 },
  circle: { width: space.s12 * 3, height: space.s12 * 3, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
