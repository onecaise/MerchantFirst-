import type { Breakdown } from '@savings/engine';
import { z } from 'zod';

/** Accuracy bar for the eval: every compared figure must be within $1. */
export const EVAL_TOLERANCE_CENTS = 100;

const cents = z.number().int();

/** The hand-checked answer for one test statement: fixtures/statements/<name>.expected.json. */
export const ExpectedResultSchema = z.object({
  totalVolumeCents: cents,
  totalFeesCents: cents,
  buckets: z
    .object({
      interchange: cents,
      card_brand: cents,
      processor_markup: cents,
      junk: cents,
      unknown: cents,
    })
    .partial(),
  pricingModel: z.enum(['interchange_plus', 'tiered', 'flat_rate', 'subscription', 'unknown']).optional(),
  notes: z.string().optional(),
});

export type ExpectedResult = z.infer<typeof ExpectedResultSchema>;

export interface FigureCheck {
  field: string;
  expectedCents: number;
  actualCents: number;
  pass: boolean;
}

/** Compare the engine's breakdown of an extraction with the expected answer, figure by figure. */
export function compareToExpected(actual: Breakdown, expected: ExpectedResult, toleranceCents: number = EVAL_TOLERANCE_CENTS): FigureCheck[] {
  const rows: Array<[string, number, number]> = [
    ['total volume', expected.totalVolumeCents, actual.totalVolumeCents],
    ['total fees', expected.totalFeesCents, actual.totalFeesCents],
  ];
  for (const [bucket, value] of Object.entries(expected.buckets) as Array<[keyof Breakdown['buckets'], number | undefined]>) {
    if (value != null) rows.push([bucket, value, actual.buckets[bucket]]);
  }
  return rows.map(([field, expectedCents, actualCents]) => ({
    field,
    expectedCents,
    actualCents,
    pass: Math.abs(actualCents - expectedCents) <= toleranceCents,
  }));
}
