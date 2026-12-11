import type { Range } from '@savings/engine';
import { useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

const DURATION_MS = 800;
/** Strong ease-out: fast start, long settle, so the final figure is readable early. */
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);
/** Figures already counted this session, by key: the count-up plays once, not on every visit or re-render. */
const counted = new Set<string>();

/**
 * A money range that counts up from zero once per `key`. Display only: every in-between value is rounded to
 * whole cents and the real figure is always the final one. Reduce Motion: no count, the final figure at once
 * (the caller cross-fades it in).
 */
export function useCountUp(target: Range, key: string): { value: Range; first: boolean } {
  const reduceMotion = useReducedMotion();
  const [first] = useState(() => !counted.has(key));
  const animate = first && !reduceMotion;
  const [t, setT] = useState(animate ? 0 : 1);

  useEffect(() => {
    counted.add(key);
    if (!animate) return;
    let frame = 0;
    const start = Date.now();
    const tick = () => {
      const p = Math.min((Date.now() - start) / DURATION_MS, 1);
      setT(easeOut(p));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // Once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (t >= 1) return { value: target, first };
  return { value: { low: Math.round(target.low * t), high: Math.round(target.high * t) }, first };
}
