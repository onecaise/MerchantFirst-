import type { LineItem, PricingModel, StatementData } from './types';

export const MAX_STATEMENTS = 3;

/**
 * Combine 1–3 monthly statements into one average month.
 * Line items with the same name and bucket are averaged; an item missing in some months counts as 0 there.
 * Rounding happens once per line item, so totals can differ from the true average by a few cents.
 */
export function averageStatements(statements: StatementData[]): StatementData {
  if (statements.length === 0) throw new Error('At least one statement is required');
  if (statements.length > MAX_STATEMENTS) throw new Error(`At most ${MAX_STATEMENTS} statements are supported`);
  if (statements.length === 1) return statements[0];

  const n = statements.length;
  const byKey = new Map<string, LineItem & { sum: number }>();
  for (const s of statements) {
    for (const item of s.lineItems) {
      const key = `${item.rawName.trim().toLowerCase()}|${item.bucket ?? 'unknown'}`;
      const existing = byKey.get(key);
      if (existing) {
        existing.sum += item.amountCents;
        existing.isEstimate = existing.isEstimate || item.isEstimate;
      } else {
        byKey.set(key, { ...item, sum: item.amountCents });
      }
    }
  }

  const lineItems: LineItem[] = [...byKey.values()].map(({ sum, ...item }) => ({
    ...item,
    amountCents: Math.round(sum / n),
  }));

  const shares = statements.map((s) => s.cardPresentShare).filter((x): x is number => x != null);
  const models = new Set<PricingModel>(statements.map((s) => s.pricingModel));

  return {
    totalVolumeCents: Math.round(statements.reduce((a, s) => a + s.totalVolumeCents, 0) / n),
    transactionCount: Math.round(statements.reduce((a, s) => a + s.transactionCount, 0) / n),
    lineItems,
    // If the processor changed pricing model between months, we can't trust one label.
    pricingModel: models.size === 1 ? statements[0].pricingModel : 'unknown',
    cardPresentShare: shares.length ? shares.reduce((a, b) => a + b, 0) / shares.length : undefined,
  };
}
