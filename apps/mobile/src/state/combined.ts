import {
  averageStatements,
  buildBreakdown,
  compareQuotes,
  compareQuotesEtfUnknown,
  type Breakdown,
  type LineItem,
  type QuoteResult,
  type StatementData,
  type SubmittedQuote,
} from '@savings/engine';

/**
 * The one combined statement every screen reads: the month documents and their averageStatements() result.
 * Fee Check, All line items, the fee sheet, the questions' prefilled values and Quotes all use the figures
 * built here, so they always agree. Pure functions only (no React), so they're unit-tested; the provider
 * lives in analysis.tsx.
 */
export interface Analysis {
  /** One per month, oldest first. Empty when previewing without an upload. */
  documentIds: string[];
  /** Each month's statement, in the same order (always at least one). */
  months: StatementData[];
  /** averageStatements(months): the statement every screen shows. */
  combined: StatementData;
  /** buildBreakdown(combined). */
  breakdown: Breakdown;
  /** The statement month, used when there's only one. */
  monthName: string;
}

export function buildAnalysis(documentIds: string[], months: StatementData[], monthName: string): Analysis {
  const combined = averageStatements(months);
  return { documentIds, months, combined, breakdown: buildBreakdown(combined), monthName };
}

/** Where the figures came from, for captions: "your October statement" or "your last 3 statements". */
export function analysisSource(a: Analysis, owner: 'your' | 'my' = 'your'): string {
  return a.months.length > 1 ? `${owner} last ${a.months.length} statements` : `${owner} ${a.monthName} statement`;
}

/** A line item of the combined statement by its printed name (the fee sheet). */
export function feeByName(a: Analysis, name: string | undefined): LineItem | undefined {
  return name == null ? undefined : a.combined.lineItems.find((i) => i.rawName === name);
}

/** Average sale in cents, or null if the statement has no transaction count. */
export function averageSaleCents(s: StatementData): number | null {
  return s.transactionCount > 0 ? Math.round(s.totalVolumeCents / s.transactionCount) : null;
}

/**
 * Quotes for this analysis. Passes every month to the engine (which averages them itself), so the result
 * matches `a.breakdown`. `etf` is the early termination fee in cents, or 'unknown' to compare both ways.
 */
export function quotesFor(
  a: Analysis,
  etf: number | 'unknown',
  quotes: SubmittedQuote[],
): { result: QuoteResult; withFee?: QuoteResult; assumedFeeCents?: number } {
  if (etf === 'unknown') {
    const both = compareQuotesEtfUnknown(a.months, quotes);
    return { result: both.withoutFee, withFee: both.withFee, assumedFeeCents: both.assumedFeeCents };
  }
  return { result: compareQuotes(a.months, { earlyTerminationFeeCents: etf }, quotes) };
}
