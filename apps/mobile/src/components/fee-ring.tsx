import type { BucketTotals } from '@savings/engine';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useColors } from '@/theme';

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

/** The Fee Check hero: one ring split by the four fee buckets, with content in the middle. */
export function FeeRing({ buckets, size = 240, stroke = 22, children }: { buckets: BucketTotals; size?: number; stroke?: number; children?: React.ReactNode }) {
  const c = useColors();
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const total = ORDER.reduce((s, b) => s + buckets[b], 0) || 1;
  const gap = 4; // px between segments
  let offset = 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="image" accessibilityLabel="Fees split into interchange, card brand fees, processor markup and junk fees">
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.line} strokeOpacity={0.35} strokeWidth={stroke} fill="none" />
        {ORDER.map((b) => {
          const len = (buckets[b] / total) * circ;
          const seg = (
            <Circle
              key={b}
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={c[bucketColorKey[b]]}
              strokeWidth={stroke}
              fill="none"
              strokeDasharray={`${Math.max(len - gap, 0)} ${circ}`}
              strokeDashoffset={-offset}
            />
          );
          offset += len;
          return seg;
        })}
      </Svg>
      {children}
    </View>
  );
}
