import { buildBreakdown, SAMPLE_STATEMENT, type FeeDictionaryEntry } from '@savings/engine';
import { describe, expect, it } from 'vitest';
import {
  buildExtractionRequest,
  extractStatement,
  compareToExpected,
  EXTRACTION_PROMPT,
  ExpectedResultSchema,
  NEEDS_REVIEW_THRESHOLD,
  DEFAULT_READER_CONFIG,
  scoreExtraction,
  StatementExtractionSchema,
  toStatementData,
  type StatementExtraction,
} from './index';

/** The engine's sample statement, as Claude would return it. */
function sampleExtraction(overrides: Partial<StatementExtraction> = {}): StatementExtraction {
  return {
    processorName: 'Example Merchant Services',
    statementMonth: '2026-10',
    pagesRead: 4,
    totalVolumeCents: 5_000_000,
    transactionCount: 1000,
    printedTotalFeesCents: 142_495,
    pricingModel: 'interchange_plus',
    cardPresentShareBps: 10_000,
    lineItems: [
      { rawName: 'Interchange Charges', amountCents: 90_000, rateBps: null, count: null, page: 2, isEstimate: false },
      { rawName: 'Visa Assessment 0.14%', amountCents: 7_000, rateBps: 14, count: null, page: 2, isEstimate: false },
      { rawName: 'Discount Rate', amountCents: 25_000, rateBps: 50, count: null, page: 3, isEstimate: false },
      { rawName: 'Transaction Fee', amountCents: 15_000, rateBps: null, count: 1000, page: 3, isEstimate: false },
      { rawName: 'PCI Non-Compliance Fee', amountCents: 3_995, rateBps: null, count: null, page: 4, isEstimate: false },
      { rawName: 'Statement Fee', amountCents: 1_500, rateBps: null, count: null, page: 4, isEstimate: false },
    ],
    ...overrides,
  };
}

const dictionary: FeeDictionaryEntry[] = [
  { alias: 'pci non-compliance fee', feeType: 'pci_non_compliance', bucket: 'junk' },
  { alias: 'statement fee', feeType: 'statement_fee', bucket: 'junk' },
];

describe('extraction schema', () => {
  it('accepts a complete extraction', () => {
    expect(StatementExtractionSchema.safeParse(sampleExtraction()).success).toBe(true);
  });

  it('accepts nulls for values the statement does not print', () => {
    const result = StatementExtractionSchema.safeParse(
      sampleExtraction({ processorName: null, statementMonth: null, printedTotalFeesCents: null, cardPresentShareBps: null }),
    );
    expect(result.success).toBe(true);
  });

  it('rejects money that is not integer cents', () => {
    expect(StatementExtractionSchema.safeParse(sampleExtraction({ totalVolumeCents: 50_000.5 })).success).toBe(false);
    const items = sampleExtraction().lineItems.map((i, n) => (n === 0 ? { ...i, amountCents: 900.0001 } : i));
    expect(StatementExtractionSchema.safeParse(sampleExtraction({ lineItems: items })).success).toBe(false);
  });

  it('rejects a pricing model the engine does not know', () => {
    expect(StatementExtractionSchema.safeParse({ ...sampleExtraction(), pricingModel: 'blended' }).success).toBe(false);
  });

  it('rejects a line item without a page number', () => {
    const { page: _page, ...noPage } = sampleExtraction().lineItems[0];
    expect(StatementExtractionSchema.safeParse(sampleExtraction({ lineItems: [noPage as never] })).success).toBe(false);
  });

  it('allows fractional basis points (0.0195% = 1.95 bps)', () => {
    const items = sampleExtraction().lineItems.map((i, n) => (n === 1 ? { ...i, rateBps: 1.95 } : i));
    expect(StatementExtractionSchema.safeParse(sampleExtraction({ lineItems: items })).success).toBe(true);
  });
});

describe('toStatementData', () => {
  it('matches the engine sample statement and its breakdown', () => {
    const data = toStatementData(sampleExtraction(), dictionary);
    expect(data.totalVolumeCents).toBe(SAMPLE_STATEMENT.totalVolumeCents);
    expect(data.transactionCount).toBe(SAMPLE_STATEMENT.transactionCount);
    expect(data.pricingModel).toBe('interchange_plus');
    expect(data.cardPresentShare).toBe(1);
    const breakdown = buildBreakdown(data);
    expect(breakdown.totalFeesCents).toBe(142_495);
    expect(breakdown.buckets).toEqual(buildBreakdown(SAMPLE_STATEMENT).buckets);
  });

  it('keeps isEstimate and leaves cardPresentShare out when not printed', () => {
    const items = sampleExtraction().lineItems.map((i, n) => (n === 0 ? { ...i, isEstimate: true } : i));
    const data = toStatementData(sampleExtraction({ lineItems: items, cardPresentShareBps: null }), dictionary);
    expect(data.lineItems[0].isEstimate).toBe(true);
    expect('cardPresentShare' in data).toBe(false);
  });
});

describe('confidence', () => {
  it('scores a clean statement 1 and does not need review', () => {
    const c = scoreExtraction(sampleExtraction());
    expect(c.score).toBe(1);
    expect(c.needsReview).toBe(false);
    expect(c.reasons).toEqual([]);
  });

  it('sends fees that do not add up to the printed total to review', () => {
    const c = scoreExtraction(sampleExtraction({ printedTotalFeesCents: 150_000 }));
    expect(c.score).toBe(0.6);
    expect(c.needsReview).toBe(true);
    expect(c.reasons[0]).toBe('Fees read add up to $1424.95, but the statement prints $1500.00.');
  });

  it('allows up to $1 of rounding against the printed total', () => {
    expect(scoreExtraction(sampleExtraction({ printedTotalFeesCents: 142_595 })).score).toBe(1);
    expect(scoreExtraction(sampleExtraction({ printedTotalFeesCents: 142_596 })).needsReview).toBe(true);
  });

  it('passes with a small deduction when no total is printed', () => {
    const c = scoreExtraction(sampleExtraction({ printedTotalFeesCents: null }));
    expect(c.score).toBe(0.9);
    expect(c.needsReview).toBe(false);
  });

  it('sends zero volume to review', () => {
    const c = scoreExtraction(sampleExtraction({ totalVolumeCents: 0 }));
    expect(c.needsReview).toBe(true);
    expect(c.reasons).toContain('No card sales volume was read.');
  });

  it('sends an empty fee list to review', () => {
    expect(scoreExtraction(sampleExtraction({ lineItems: [], printedTotalFeesCents: null })).needsReview).toBe(true);
  });

  it('sends negative fees to review without naming them', () => {
    const items = [...sampleExtraction().lineItems, { rawName: 'Secret Credit Name', amountCents: -500, rateBps: null, count: null, page: 4, isEstimate: false }];
    const c = scoreExtraction(sampleExtraction({ lineItems: items, printedTotalFeesCents: 141_995 }));
    expect(c.score).toBe(0.8);
    expect(c.needsReview).toBe(true);
    expect(c.reasons).toEqual(['1 fee line is negative (a credit or a misread).']);
    expect(c.reasons.join(' ')).not.toContain('Secret');
  });

  it('sends an unknown pricing model to review', () => {
    const c = scoreExtraction(sampleExtraction({ pricingModel: 'unknown' }));
    expect(c.score).toBe(0.8);
    expect(c.needsReview).toBe(true);
  });

  it('never goes below 0 and orders reasons worst first', () => {
    const c = scoreExtraction(sampleExtraction({ totalVolumeCents: 0, lineItems: [], transactionCount: 0, pricingModel: 'unknown' }));
    expect(c.score).toBe(0);
    expect(c.reasons[0]).toBe('No card sales volume was read.');
    expect(c.reasons.at(-1)).toBe('No transaction count was read.');
  });

  it('uses 0.85 as the review threshold', () => {
    expect(NEEDS_REVIEW_THRESHOLD).toBe(0.85);
  });
});

describe('extraction request', () => {
  it('sends files before the instruction, uses the current Sonnet and the fixed prompt', () => {
    const req = buildExtractionRequest([
      { mediaType: 'application/pdf', base64: 'JVBERi0=' },
      { mediaType: 'image/jpeg', base64: '/9j/' },
    ]);
    expect(req.model).toBe(DEFAULT_READER_CONFIG.readerModel);
    expect(DEFAULT_READER_CONFIG.readerModel).toBe('claude-sonnet-5-5');
    expect(req.system).toBe(EXTRACTION_PROMPT);
    const content = req.messages[0].content;
    expect(content.map((b) => b.type)).toEqual(['document', 'image', 'text']);
  });

  it('prompt states the non-negotiables', () => {
    expect(EXTRACTION_PROMPT).toMatch(/Read every page/);
    expect(EXTRACTION_PROMPT).toMatch(/integer cents/);
    expect(EXTRACTION_PROMPT).toMatch(/basis points/);
    expect(EXTRACTION_PROMPT).toMatch(/Never guess/);
    expect(EXTRACTION_PROMPT).toMatch(/isEstimate/);
  });
});

describe('expected results', () => {
  it('compares volume, total fees and each listed bucket within $1', () => {
    const breakdown = buildBreakdown(toStatementData(sampleExtraction(), dictionary));
    const expected = ExpectedResultSchema.parse({
      totalVolumeCents: 5_000_000,
      totalFeesCents: 142_400,
      buckets: { interchange: 90_000, card_brand: 7_000, processor_markup: 40_000, junk: 5_700 },
    });
    const rows = compareToExpected(breakdown, expected);
    expect(rows.map((r) => [r.field, r.pass])).toEqual([
      ['total volume', true],
      ['total fees', true],
      ['interchange', true],
      ['card_brand', true],
      ['processor_markup', true],
      ['junk', false],
    ]);
  });

  it('rejects expected money that is not integer cents', () => {
    expect(ExpectedResultSchema.safeParse({ totalVolumeCents: 1.5, totalFeesCents: 1, buckets: {} }).success).toBe(false);
  });
});

describe('extractStatement', () => {
  /** A stand-in client whose stream resolves to the given message. Records the request it was sent. */
  function fakeClient(message: Record<string, unknown>) {
    const sent: unknown[] = [];
    const client = {
      beta: {
        messages: {
          stream(body: unknown) {
            sent.push(body);
            return { finalMessage: async () => ({ model: DEFAULT_READER_CONFIG.readerModel, usage: { input_tokens: 10, output_tokens: 20 }, ...message }) };
          },
        },
      },
    };
    return { client: client as unknown as Parameters<typeof extractStatement>[0], sent };
  }
  const pdf = [{ mediaType: 'application/pdf' as const, base64: 'JVBERi0=' }];

  it('returns the parsed extraction', async () => {
    const { client, sent } = fakeClient({ stop_reason: 'end_turn', parsed_output: sampleExtraction() });
    const result = await extractStatement(client, pdf);
    expect(result.ok && result.extraction.totalVolumeCents).toBe(5_000_000);
    expect(result.ok && result.outputTokens).toBe(20);
    expect(sent).toHaveLength(1);
  });

  it('reports a refusal, a truncated answer and an answer that does not match the schema', async () => {
    expect(await extractStatement(fakeClient({ stop_reason: 'refusal', parsed_output: null }).client, pdf)).toMatchObject({ ok: false, error: 'refused' });
    expect(await extractStatement(fakeClient({ stop_reason: 'max_tokens', parsed_output: null }).client, pdf)).toMatchObject({ ok: false, error: 'truncated' });
    expect(
      await extractStatement(fakeClient({ stop_reason: 'end_turn', parsed_output: { ...sampleExtraction(), totalVolumeCents: 'lots' } }).client, pdf),
    ).toMatchObject({ ok: false, error: 'unparseable' });
  });
});
