import { classifyLineItems, type FeeDictionaryEntry, type LineItem, type PricingModel, type StatementData } from '@savings/engine';
import { z } from 'zod';

/**
 * What Claude returns for one card processing statement.
 *
 * Every field is present in every response. "Not printed" is `null`, never a guess (structured
 * outputs require every property, so optional values are nullable rather than omitted).
 * Money is integer cents; rates are basis points (CLAUDE.md rule 1).
 */

export const PRICING_MODELS = ['interchange_plus', 'tiered', 'flat_rate', 'subscription', 'unknown'] as const satisfies readonly PricingModel[];

export const ExtractedLineItemSchema = z.object({
  rawName: z.string().describe('The fee name exactly as printed, including capitalization and punctuation.'),
  amountCents: z.number().int().describe('The charge in integer cents. A credit or refund is negative.'),
  rateBps: z
    .number()
    .nullable()
    .describe('The percentage rate printed beside the fee, in basis points (0.14% = 14). null if no rate is printed.'),
  count: z.number().int().nullable().describe('The number of items or transactions printed beside the fee. null if none is printed.'),
  page: z.number().int().describe('The 1-based page number the fee is printed on.'),
  isEstimate: z
    .boolean()
    .describe('true only if amountCents was not printed and was computed from a printed rate and a printed base. Otherwise false.'),
});

export const StatementExtractionSchema = z.object({
  processorName: z.string().nullable().describe('The processor or ISO that issued the statement, as printed. null if not printed.'),
  statementMonth: z
    .string()
    .nullable()
    .describe('The month the statement covers, as YYYY-MM. null if no period is printed.'),
  pagesRead: z.number().int().describe('How many pages of the statement you read.'),
  totalVolumeCents: z.number().int().describe('Total card sales volume for the period in integer cents (gross sales before refunds, as printed).'),
  transactionCount: z.number().int().describe('Total number of card transactions for the period. 0 if not printed.'),
  printedTotalFeesCents: z
    .number()
    .int()
    .nullable()
    .describe('The total fees the statement itself prints, in integer cents. null if the statement prints no fee total.'),
  pricingModel: z.enum(PRICING_MODELS).describe('How the processor prices: interchange_plus, tiered, flat_rate, subscription, or unknown.'),
  cardPresentShareBps: z
    .number()
    .int()
    .nullable()
    .describe('Share of volume that was card-present (swiped, dipped, tapped), in basis points (100% = 10000). null if not printed.'),
  lineItems: z.array(ExtractedLineItemSchema).describe('Every fee charged on every page, one entry per printed fee line.'),
});

export type ExtractedLineItem = z.infer<typeof ExtractedLineItemSchema>;
export type StatementExtraction = z.infer<typeof StatementExtractionSchema>;

/** Engine line item from an extracted one. Rate, count and page stay with the reader (they go to `line_items`). */
export function toLineItem(item: ExtractedLineItem): LineItem {
  return { rawName: item.rawName, amountCents: item.amountCents, isEstimate: item.isEstimate };
}

/**
 * The engine's StatementData for an extraction, with every line item classified into a fee bucket
 * by the engine (rule 2: classification lives in packages/engine, not here).
 */
export function toStatementData(extraction: StatementExtraction, dictionary: FeeDictionaryEntry[]): StatementData {
  const data: StatementData = {
    totalVolumeCents: extraction.totalVolumeCents,
    transactionCount: extraction.transactionCount,
    pricingModel: extraction.pricingModel,
    lineItems: classifyLineItems(extraction.lineItems.map(toLineItem), dictionary),
  };
  if (extraction.cardPresentShareBps != null) data.cardPresentShare = extraction.cardPresentShareBps / 10000;
  return data;
}
