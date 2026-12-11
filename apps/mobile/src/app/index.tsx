import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { PrimaryButton } from '@/components/button';
import { ChoiceGrid, type Choice } from '@/components/choice-tile';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { radius, space, useColors } from '@/theme';

type Kind = 'established' | 'new';

const KINDS: Choice<Kind>[] = [
  { value: 'established', label: 'I take cards now', icon: 'creditcard' },
  { value: 'new', label: "I'm just opening", icon: 'house' },
];

/** Welcome (Main.png layout): the app icon concept on a soft brand circle, one question, one action. */
export default function Welcome() {
  const [kind, setKind] = useState<Kind>('established');
  return (
    <Screen
      header={<View style={{ height: space.s6 }} />}
      footer={<PrimaryButton title="Continue" onPress={() => router.push({ pathname: '/upload', params: { kind } })} />}>
      <View style={styles.hero}>
        <IconMark />
      </View>
      <View style={{ gap: space.s2 }}>
        <Text variant="title" accessibilityRole="header" style={styles.center}>Stop overpaying to take cards</Text>
        <Text tone="inkMuted" style={styles.center}>See every fee in plain words.</Text>
      </View>
      <ChoiceGrid height="short" choices={KINDS} selected={[kind]} onToggle={setKind} />
    </Screen>
  );
}

/** Bar positions in a 120-unit box: the third bar is the junk fee, under the magnifier. */
const BARS = [
  { x: 20, h: 34 },
  { x: 42, h: 54 },
  { x: 64, h: 40, junk: true },
  { x: 86, h: 46 },
] as const;
const BASE = 92;
const BAR_W = 14;
const LENS = { cx: 71, cy: 58, r: 19 } as const;

/** The app icon concept: a magnifier over fee bars, one of them orange. Decorative. */
function IconMark() {
  const c = useColors();
  const size = space.s12 * 3 + space.s6;
  const handle = LENS.r * Math.SQRT1_2;
  return (
    <View
      style={[styles.circle, { width: size, height: size, backgroundColor: c.brandSoft }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Svg width={size * 0.72} height={size * 0.72} viewBox="0 0 120 120">
        {BARS.map((b) => (
          <Rect
            key={b.x}
            x={b.x}
            y={BASE - b.h}
            width={BAR_W}
            height={b.h}
            rx={4}
            fill={'junk' in b ? c.feeJunk : c.feeBrand}
            opacity={'junk' in b ? 1 : 0.55}
          />
        ))}
        <Circle cx={LENS.cx} cy={LENS.cy} r={LENS.r} stroke={c.brand} strokeWidth={7} fill="none" />
        <Line
          x1={LENS.cx + handle + 2}
          y1={LENS.cy + handle + 2}
          x2={LENS.cx + handle + 20}
          y2={LENS.cy + handle + 20}
          stroke={c.brand}
          strokeWidth={10}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: space.s4 },
  circle: { borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
