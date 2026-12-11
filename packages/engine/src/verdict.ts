import type { Breakdown } from './breakdown';
import type { LineItem } from './types';

/**
 * The one money fact Fee Check leads with.
 * - Junk fees on the statement: what they cost a year (12 × the monthly junk total). Dropping them needs no switch.
 * - No junk fees: the processor's monthly markup, the part a merchant can negotiate.
 * `estimated` is true when any line behind the figure was estimated rather than read, so the UI says "estimated".
 */
export type FeeCheckVerdict =
  | { kind: 'junk'; yearlyCents: number; estimated: boolean }
  | { kind: 'markup'; monthlyCents: number; estimated: boolean };

export function feeCheckVerdict(breakdown: Breakdown, lineItems: LineItem[]): FeeCheckVerdict {
  const junkMonthly = breakdown.buckets.junk;
  if (junkMonthly > 0) {
    return { kind: 'junk', yearlyCents: junkMonthly * 12, estimated: breakdown.junkFees.some((i) => i.isEstimate === true) };
  }
  return {
    kind: 'markup',
    monthlyCents: breakdown.buckets.processor_markup,
    estimated: lineItems.some((i) => i.bucket === 'processor_markup' && i.isEstimate === true),
  };
}
