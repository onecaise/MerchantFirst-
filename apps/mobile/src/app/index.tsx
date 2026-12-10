import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '@/components/button';
import { PressableScale } from '@/components/pressable-scale';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { radius, space, useColors } from '@/theme';

type Kind = 'established' | 'new';

/** Welcome: one hero, one question (which kind of business), one primary action. */
export default function Welcome() {
  const c = useColors();
  const [kind, setKind] = useState<Kind>('established');
  return (
    <Screen footer={<PrimaryButton title="Continue" onPress={() => router.push({ pathname: '/upload', params: { kind } })} />}>
      <View style={styles.hero}>
        <View style={[styles.heroIcon, { backgroundColor: c.brandSoft }]}>
          <SymbolView name="magnifyingglass" size={56} tintColor={c.brand} weight="semibold" />
        </View>
        <Text variant="title" style={styles.center}>See what you really pay to take cards</Text>
        <Text tone="inkMuted" style={styles.center}>Free. Every fee named and explained, and real quotes if you can pay less.</Text>
      </View>
      <View style={{ gap: space.s3 }}>
        <Tile
          selected={kind === 'established'}
          icon="building.2"
          title="I already take cards"
          detail="Upload a processing statement"
          onPress={() => setKind('established')}
        />
        <Tile
          selected={kind === 'new'}
          icon="sparkles"
          title="I'm just starting"
          detail="Check a quote or contract you were offered"
          onPress={() => setKind('new')}
        />
      </View>
    </Screen>
  );
}

function Tile({ selected, icon, title, detail, onPress }: { selected: boolean; icon: React.ComponentProps<typeof SymbolView>['name']; title: string; detail: string; onPress: () => void }) {
  const c = useColors();
  return (
    <PressableScale
      haptic
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[styles.tile, { backgroundColor: c.surfaceRaised, borderColor: selected ? c.brand : 'transparent' }]}>
      <SymbolView name={icon} size={26} tintColor={selected ? c.brand : c.inkMuted} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="headline">{title}</Text>
        <Text variant="label" tone="inkMuted">{detail}</Text>
      </View>
      <SymbolView name={selected ? 'checkmark.circle.fill' : 'circle'} size={24} tintColor={selected ? c.brand : c.line} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.s4, paddingTop: space.s12 * 2, paddingBottom: space.s6 },
  heroIcon: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center', marginBottom: space.s4 },
  center: { textAlign: 'center' },
  tile: { flexDirection: 'row', alignItems: 'center', gap: space.s4, padding: space.s4, minHeight: 72, borderRadius: radius.md, borderWidth: 2 },
});
