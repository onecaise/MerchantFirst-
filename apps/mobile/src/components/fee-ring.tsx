import type { BucketTotals } from '@savings/engine';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useColors } from '@/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const DRAW_MS = 900;
const FADE_MS = 250;
/** Rings already drawn this session, by key: the draw-in plays once per statement, not on every visit. */
const drawn = new Set<string>();

const ORDER = ['interchange', 'card_brand', 'processor_markup', 'junk'] as const;
export const bucketColorKey = {
  interchange: 'feeInterchange',
  card_brand: 'feeBrand',
  processor_markup: 'feeMarkup',
  junk: 'feeJunk',
} as const;
export const bucketLabel = {
  interchange: 'Interchange',
  card_brand: 'Card brand fees',
  processor_markup: 'Processor markup',
  junk: 'Junk fees',
} as const;

/** The hole inside a ring of this size: center content must fit in it. */
export const ringHole = (size: number, stroke: number) => size - stroke * 2;

/**
 * The Fee Check hero: one ring split by the four fee buckets, with content in the middle.
 * The ring draws in clockwise once for each `drawKey` (the statement it shows). Reduce Motion: a cross-fade instead.
 * Children sit in a box 80% of the hole's width so the center text never touches the ring.
 */
export function FeeRing({
  buckets,
  size = 240,
  stroke = 22,
  drawKey,
  children,
}: {
  buckets: BucketTotals;
  size?: number;
  stroke?: number;
  drawKey: string;
  children?: ReactNode;
}) {
  const c = useColors();
  const reduceMotion = useReducedMotion();
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const total = ORDER.reduce((s, b) => s + buckets[b], 0) || 1;
  const first = !drawn.has(drawKey);
  const progress = useSharedValue(first && !reduceMotion ? 0 : 1);
  const opacity = useSharedValue(first && reduceMotion ? 0 : 1);

  useEffect(() => {
    if (!first) return;
    drawn.add(drawKey);
    if (reduceMotion) opacity.set(withTiming(1, { duration: FADE_MS }));
    else progress.set(withTiming(1, { duration: DRAW_MS, easing: EASE_OUT }));
    // Runs once per mount; the shared values are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  let start = 0;
  const segments = ORDER.map((b) => {
    const len = (buckets[b] / total) * circ;
    const seg = { bucket: b, start, len };
    start += len;
    return seg;
  });

  return (
    <View
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      accessibilityRole="image"
      accessibilityLabel="Fees split into interchange, card brand fees, processor markup and junk fees">
      <Animated.View style={[{ position: 'absolute', width: size, height: size, transform: [{ rotate: '-90deg' }] }, fade]}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.line} strokeOpacity={0.35} strokeWidth={stroke} fill="none" />
          {segments.map((s) => (
            <Segment key={s.bucket} {...s} progress={progress} circ={circ} size={size} r={r} stroke={stroke} color={c[bucketColorKey[s.bucket]]} />
          ))}
        </Svg>
      </Animated.View>
      <View style={{ width: ringHole(size, stroke) * 0.8, alignItems: 'center' }}>{children}</View>
    </View>
  );
}

const GAP = 4; // px between segments

function Segment({
  start,
  len,
  progress,
  circ,
  size,
  r,
  stroke,
  color,
}: {
  start: number;
  len: number;
  progress: SharedValue<number>;
  circ: number;
  size: number;
  r: number;
  stroke: number;
  color: string;
}) {
  const props = useAnimatedProps(() => {
    const visible = Math.min(Math.max(progress.get() * circ - start, 0), len);
    return { strokeDasharray: [Math.max(visible - GAP, 0), circ] };
  });
  return (
    <AnimatedCircle
      cx={size / 2}
      cy={size / 2}
      r={r}
      stroke={color}
      strokeWidth={stroke}
      fill="none"
      strokeDashoffset={-start}
      animatedProps={props}
    />
  );
}
