import type { Breakdown } from './breakdown';
import type { StatementData } from './types';

export interface Range {
  low: number;
  high: number;
}

/** How far estimated interchange + brand fees may be off, in bps of the estimate. Tune with Phase 0 statements. */
export const DEFAULT_ESTIMATE_SPREAD_BPS = 1000; // ±10%

/** True when any pass-through line (interchange or card brand) was estimated rather than read from the statement. */
export function passThroughIsEstimated(statement: StatementData): boolean {
  return statement.lineItems.some(
    (i) => i.isEstimate && (i.bucket === 'interchange' || i.bucket === 'card_brand'),
  );
}

/**
 * The pass-through cost any processor must charge, as a range.
 * Exact (low = high) when the statement lists real interchange; ± spread on the estimated part otherwise.
 */
export function passThroughRange(
  statement: StatementData,
  breakdown: Breakdown,
  spreadBps = DEFAULT_ESTIMATE_SPREAD_BPS,
): Range {
  const estimated = statement.lineItems
    .filter((i) => i.isEstimate && (i.bucket === 'interchange' || i.bucket === 'card_brand'))
    .reduce((s, i) => s + i.amountCents, 0);
  const delta = Math.round((estimated * spreadBps) / 10000);
  return { low: breakdown.passThroughCents - delta, high: breakdown.passThroughCents + delta };
}

export const mid = (r: Range): number => Math.round((r.low + r.high) / 2);
