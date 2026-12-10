import { PRICING_MODELS, type StatementExtraction } from './schema';

/** Below this, an extraction goes to `needs_review` and the merchant sees "We're double-checking" (CLAUDE.md rule 9). Tune later. */
export const NEEDS_REVIEW_THRESHOLD = 0.85;

/** How far the line items may drift from the statement's printed fee total before it counts as a mismatch. */
export const TOTAL_FEES_TOLERANCE_CENTS = 100;

export type CheckId =
  | 'volume_positive'
  | 'has_line_items'
  | 'fees_match_printed_total'
  | 'printed_total_present'
  | 'no_negative_fees'
  | 'pricing_model_known'
  | 'transaction_count_positive';

export interface ConfidenceCheck {
  id: CheckId;
  passed: boolean;
  /** Points (out of 100) taken off the score when the check fails. */
  penalty: number;
  /** Plain-language reason. Figures and counts only: never a fee name or other statement text (rule 7). */
  reason: string;
}

export interface Confidence {
  /** 0–1. */
  score: number;
  needsReview: boolean;
  /** Reasons for every failed check, worst first. Empty when every check passed. */
  reasons: string[];
  checks: ConfidenceCheck[];
}

function dollars(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

export function lineItemsTotalCents(extraction: StatementExtraction): number {
  return extraction.lineItems.reduce((sum, item) => sum + item.amountCents, 0);
}

/**
 * Sanity checks on an extraction, scored out of 100 and returned as 0–1.
 * A failed check that means the numbers are likely wrong (no volume, no fees, fees that don't add up to the
 * printed total) costs enough on its own to send the statement to review.
 */
export function scoreExtraction(extraction: StatementExtraction): Confidence {
  const sum = lineItemsTotalCents(extraction);
  const printed = extraction.printedTotalFeesCents;
  const negatives = extraction.lineItems.filter((i) => i.amountCents < 0).length;

  const checks: ConfidenceCheck[] = [
    {
      id: 'volume_positive',
      passed: extraction.totalVolumeCents > 0,
      penalty: 60,
      reason: 'No card sales volume was read.',
    },
    {
      id: 'has_line_items',
      passed: extraction.lineItems.length > 0,
      penalty: 60,
      reason: 'No fees were read.',
    },
    {
      id: 'fees_match_printed_total',
      passed: printed == null || Math.abs(sum - printed) <= TOTAL_FEES_TOLERANCE_CENTS,
      penalty: 40,
      reason: `Fees read add up to ${dollars(sum)}, but the statement prints ${printed == null ? 'no total' : dollars(printed)}.`,
    },
    {
      id: 'printed_total_present',
      passed: printed != null,
      penalty: 10,
      reason: 'The statement prints no fee total, so the fees read could not be checked against one.',
    },
    {
      id: 'no_negative_fees',
      passed: negatives === 0,
      penalty: 20,
      reason: `${negatives} fee ${negatives === 1 ? 'line is' : 'lines are'} negative (a credit or a misread).`,
    },
    {
      id: 'pricing_model_known',
      passed: extraction.pricingModel !== 'unknown' && PRICING_MODELS.includes(extraction.pricingModel),
      penalty: 20,
      reason: 'The pricing model could not be identified.',
    },
    {
      id: 'transaction_count_positive',
      passed: extraction.transactionCount > 0,
      penalty: 10,
      reason: 'No transaction count was read.',
    },
  ];

  const failed = checks.filter((c) => !c.passed).sort((a, b) => b.penalty - a.penalty);
  const points = Math.max(0, 100 - failed.reduce((sum, c) => sum + c.penalty, 0));
  const score = points / 100;
  return { score, needsReview: score < NEEDS_REVIEW_THRESHOLD, reasons: failed.map((c) => c.reason), checks };
}
