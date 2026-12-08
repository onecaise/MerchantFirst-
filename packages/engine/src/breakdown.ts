import type { Bucket, LineItem, StatementData } from './types';

export type BucketTotals = Record<Bucket, number>;

export function bucketTotals(items: LineItem[]): BucketTotals {
  const totals: BucketTotals = { interchange: 0, card_brand: 0, processor_markup: 0, junk: 0, unknown: 0 };
  for (const item of items) totals[item.bucket ?? 'unknown'] += item.amountCents;
  return totals;
}

export function totalFees(items: LineItem[]): number {
  return items.reduce((sum, i) => sum + i.amountCents, 0);
}

/** Effective rate in basis points: total fees ÷ total volume. */
export function effectiveRateBps(feesCents: number, volumeCents: number): number {
  if (volumeCents <= 0) return 0;
  return (feesCents * 10000) / volumeCents;
}

export interface Breakdown {
  totalVolumeCents: number;
  totalFeesCents: number;
  effectiveRateBps: number;
  buckets: BucketTotals;
  junkFees: LineItem[];
  /** Interchange + card brand fees: what any processor must pass through. */
  passThroughCents: number;
}

export function buildBreakdown(statement: StatementData): Breakdown {
  const buckets = bucketTotals(statement.lineItems);
  const fees = totalFees(statement.lineItems);
  return {
    totalVolumeCents: statement.totalVolumeCents,
    totalFeesCents: fees,
    effectiveRateBps: effectiveRateBps(fees, statement.totalVolumeCents),
    buckets,
    junkFees: statement.lineItems.filter((i) => i.bucket === 'junk'),
    passThroughCents: buckets.interchange + buckets.card_brand,
  };
}
