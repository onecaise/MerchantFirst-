import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';
import { SecondaryButton } from '@/components/button';
import { PressableScale } from '@/components/pressable-scale';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { radius, space, useColors } from '@/theme';

/** Upload: three ways in. Until the backend exists every path reads the sample statement. */
export default function Upload() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const isNew = kind === 'new';
  const read = () => router.push('/reading');
  return (
    <Screen footer={<SecondaryButton title="Try it with a sample statement" onPress={read} />}>
      <Text tone="inkMuted">
        {isNew
          ? 'Add the quote or contract a processor gave you. We read it and show what it would really cost.'
          : 'Use your most recent monthly statement from your card processor. Up to 3 months gives a steadier picture.'}
      </Text>
      <View style={{ gap: space.s3 }}>
        <Option icon="camera.viewfinder" title="Scan paper pages" detail="Use your camera" onPress={read} />
        <Option icon="doc.text" title="Choose a PDF" detail="From Files or email" onPress={read} />
        <Option icon="envelope" title="Forward by email" detail="Send it to your private app address" onPress={read} />
      </View>
      <View style={styles.privacy}>
        <SymbolView name="lock.fill" size={14} tintColor={useColors().inkMuted} />
        <Text variant="caption" tone="inkMuted" style={{ flex: 1 }}>
          Your statement stays private. Processors see an anonymous summary only if you ask for quotes.
        </Text>
      </View>
    </Screen>
  );
}

function Option({ icon, title, detail, onPress }: { icon: React.ComponentProps<typeof SymbolView>['name']; title: string; detail: string; onPress: () => void }) {
  const c = useColors();
  return (
    <PressableScale accessibilityRole="button" onPress={onPress} style={[styles.option, { backgroundColor: c.surfaceRaised }]}>
      <View style={[styles.iconTile, { backgroundColor: c.brandSoft }]}>
        <SymbolView name={icon} size={22} tintColor={c.brand} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="headline">{title}</Text>
        <Text variant="label" tone="inkMuted">{detail}</Text>
      </View>
      <SymbolView name="chevron.right" size={14} tintColor={c.inkMuted} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: space.s4, padding: space.s4, minHeight: 72, borderRadius: radius.md },
  iconTile: { width: 44, height: 44, borderRadius: radius.sm + 2, alignItems: 'center', justifyContent: 'center' },
  privacy: { flexDirection: 'row', gap: space.s2, alignItems: 'flex-start' },
});
