import { SymbolView } from 'expo-symbols';
import { Linking, StyleSheet, View } from 'react-native';
import { space, useColors } from '@/theme';
import { Card } from './card';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

/**
 * A short message in a card: why an upload can't go ahead yet, or that a permission is off. With `settings`,
 * a text button opens this app's page in Settings. Announced to VoiceOver when it appears.
 */
export function Notice({ message, settings }: { message: string; settings?: boolean }) {
  const c = useColors();
  return (
    <Card style={styles.card}>
      <View style={styles.row} accessible accessibilityRole="alert" accessibilityLiveRegion="polite" accessibilityLabel={message}>
        <SymbolView name="exclamationmark.circle.fill" size={20} tintColor={c.warning} />
        <Text variant="label" style={styles.text}>{message}</Text>
      </View>
      {settings ? (
        <PressableScale accessibilityRole="button" onPress={() => void Linking.openSettings()} style={styles.action}>
          <Text variant="headline" tone="brand">Open Settings</Text>
        </PressableScale>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.s1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s3 },
  text: { flexShrink: 1 },
  action: { minHeight: space.rowHeight, justifyContent: 'center', paddingLeft: space.s8 },
});
