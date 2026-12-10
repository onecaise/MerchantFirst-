import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Card } from '@/components/card';
import { Text } from '@/components/text';
import { sampleStatementInfo } from '@/data/sample';
import { useAnalysis } from '@/state/analysis';
import { space, useColors } from '@/theme';
import { parseDocumentIds } from '@/upload/months';

const RING = space.s12 * 3;
const STROKE = space.s3;

type Outcome = 'ok' | 'review' | 'cant-read';
const DESTINATION = { ok: '/fee-check', review: '/review', 'cant-read': '/cant-read' } as const;

/**
 * Reading your statement (Reading.png). Upload passes `documentIds`: one per month, comma-separated (from
 * uploadStatement, once per month). It puts them in the shared analysis (useAnalysis), which every later screen
 * reads. With the backend this follows each document's reader job and goes on when all are done; for now it
 * steps through the months, then goes to Fee Check, or to the double-checking or can't-read state when
 * previewing (`?outcome=review|cant-read`).
 */
export default function Reading() {
  const c = useColors();
  const { outcome: raw, documentIds: idsParam } = useLocalSearchParams<{ outcome?: string; documentIds?: string }>();
  const outcome: Outcome = raw === 'review' || raw === 'cant-read' ? raw : 'ok';
  const { months, setDocuments } = useAnalysis();
  const [done, setDone] = useState(0);
  useEffect(() => setDocuments(parseDocumentIds(idsParam)), [idsParam, setDocuments]);
  const monthCount = months.length;
  const lineItemCount = months.reduce((n, m) => n + m.lineItems.length, 0);

  const steps = [
    monthCount > 1 ? `Found ${monthCount} months` : `Found ${sampleStatementInfo.pages} pages`,
    `Read ${lineItemCount} line items`,
    'Sorting every fee',
  ];

  useEffect(() => {
    if (done >= steps.length) {
      const t = setTimeout(() => router.replace(DESTINATION[outcome]), 300);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setDone((d) => d + 1), 700);
    return () => clearTimeout(t);
  }, [done, outcome, steps.length]);

  return (
    <View style={[styles.screen, { backgroundColor: c.surfaceSunken }]}>
      <SpinnerRing />
      <View style={{ gap: space.s2 }}>
        <Text variant="title" accessibilityRole="header" style={styles.center}>
          {monthCount > 1 ? 'Reading your statements' : 'Reading your statement'}
        </Text>
        <Text tone="inkMuted" style={styles.center}>About a minute. You can leave the app; we'll send a notification.</Text>
      </View>
      <Card style={styles.steps}>
        {steps.map((label, i) => {
          const isDone = i < done;
          return (
            <View key={label} style={styles.step} accessible accessibilityLabel={`${label}${isDone ? ', done' : ''}`}>
              <SymbolView
                name={isDone ? 'checkmark.circle.fill' : 'circle.dashed'}
                size={22}
                tintColor={isDone ? c.brand : c.line}
              />
              <Text tone={isDone ? 'ink' : 'inkMuted'}>{label}</Text>
            </View>
          );
        })}
      </Card>
    </View>
  );
}

/** Three-quarter brand arc turning around a document icon. Reduce Motion: the arc holds still. */
function SpinnerRing() {
  const c = useColors();
  const reduceMotion = useReducedMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (!reduceMotion) turn.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.linear }), -1);
    return () => cancelAnimation(turn);
  }, [reduceMotion, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360}deg` }] }));
  const r = (RING - STROKE) / 2;
  const circ = 2 * Math.PI * r;
  return (
    <View style={styles.ring} accessibilityRole="progressbar" accessibilityLabel="Reading your statement">
      <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
        <Circle cx={RING / 2} cy={RING / 2} r={r} stroke={c.line} strokeOpacity={0.5} strokeWidth={STROKE} fill="none" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, spin]}>
        <Svg width={RING} height={RING}>
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={r}
            stroke={c.brand}
            strokeWidth={STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circ * 0.72} ${circ}`}
          />
        </Svg>
      </Animated.View>
      <SymbolView name="doc.text.fill" size={44} tintColor={c.brand} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.s8, padding: space.s6 },
  center: { textAlign: 'center' },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  steps: { alignSelf: 'stretch', marginHorizontal: space.s6, paddingHorizontal: space.s6, paddingVertical: space.s6, gap: space.s4 },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.s3 },
});
