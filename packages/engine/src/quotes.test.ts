import { describe, expect, it } from 'vitest';
import { averageStatements, buildBreakdown, compareQuotes, compareQuotesEtfUnknown, ENGINE_VERSION, passThroughRange, SAMPLE_STATEMENT, TYPICAL_EARLY_TERMINATION_FEE_CENTS, type StatementData, type SubmittedQuote } from './index';

const q = (over: Partial<SubmittedQuote> & Pick<SubmittedQuote, 'id' | 'pricing'>): SubmittedQuote => ({
  partnerId: over.id,
  partnerName: over.id,
  isAffiliated: false,
  setupFeeCents: 0,
  equipmentCostCents: 0,
  contractMonths: 0,
  earlyTerminationFeeCents: 0,
  submittedAt: '2026-12-10T10:00:00Z',
  ...over,
});
const noEtf = { earlyTerminationFeeCents: 0 };
// Current fees: 142,495/mo. Pass-through 97,000.
const icPlus = q({ id: 'ic', pricing: { model: 'interchange_plus', markupBps: 20, perTxnCents: 8, monthlyFeeCents: 1000 } }); // 116,000
const flat = q({ id: 'flat', pricing: { model: 'flat_rate', cardPresentBps: 260, cardNotPresentBps: 290, perTxnCents: 10, monthlyFeeCents: 0 } }); // 140,000

describe('engine version', () => {
  it('is bumped for the v2 quote engine', () => expect(ENGINE_VERSION).toBe('0.2.0'));
});

describe('compareQuotes', () => {
  it('ranks by 12-month net savings with exact figures when interchange is real', () => {
    const r = compareQuotes([SAMPLE_STATEMENT], noEtf, [flat, icPlus]);
    expect(r.ranked.map((c) => c.quoteId)).toEqual(['ic', 'flat']);
    expect(r.ranked[0].projectedMonthlyCostCents).toEqual({ low: 116_000, high: 116_000 });
    expect(r.ranked[0].monthlySavingsCents).toEqual({ low: 26_495, high: 26_495 });
    expect(r.ranked[0].net12MonthSavingsCents.low).toBe(26_495 * 12);
    expect(r.ranked.map((c) => c.rank)).toEqual([1, 2]);
    expect(r.noBetterOption).toBe(false);
  });

  it('subtracts setup, equipment and the current early termination fee', () => {
    const withCosts = q({ ...icPlus, id: 'costs', setupFeeCents: 5_000, equipmentCostCents: 30_000 });
    const r = compareQuotes([SAMPLE_STATEMENT], { earlyTerminationFeeCents: 49_500 }, [withCosts]);
    expect(r.ranked[0].switchingCostCents).toBe(84_500);
    expect(r.ranked[0].net12MonthSavingsCents.low).toBe(26_495 * 12 - 84_500);
    expect(r.ranked[0].assumptions).toContain('Includes your current early termination fee');
  });

  it('never pads: quotes that do not save go to notBetter and the renegotiation script is offered', () => {
    const pricey = q({ id: 'pricey', pricing: { model: 'flat_rate', cardPresentBps: 350, cardNotPresentBps: 350, perTxnCents: 30, monthlyFeeCents: 0 } });
    const r = compareQuotes([SAMPLE_STATEMENT], noEtf, [pricey]);
    expect(r.ranked).toHaveLength(0);
    expect(r.notBetter.map((c) => c.quoteId)).toEqual(['pricey']);
    expect(r.noBetterOption).toBe(true);
    expect(r.renegotiate.monthlyCents).toBe(5_495);
    expect(r.renegotiate.junkFees).toHaveLength(2);
  });

  it('ranks Tap Swipe by the same math: no boost, flagged only', () => {
    const tapSwipe = q({ id: 'tapswipe', isAffiliated: true, pricing: { model: 'interchange_plus', markupBps: 30, perTxnCents: 10, monthlyFeeCents: 1000 } });
    const r = compareQuotes([SAMPLE_STATEMENT], noEtf, [tapSwipe, icPlus]);
    expect(r.ranked[0].quoteId).toBe('ic');
    expect(r.ranked.find((c) => c.quoteId === 'tapswipe')!.isAffiliated).toBe(true);
  });

  it('breaks exact ties by submission time, never by affiliation', () => {
    const early = q({ ...icPlus, id: 'early', submittedAt: '2026-12-10T09:00:00Z' });
    const tapSwipeLate = q({ ...icPlus, id: 'ts-late', isAffiliated: true, submittedAt: '2026-12-10T11:00:00Z' });
    const r = compareQuotes([SAMPLE_STATEMENT], noEtf, [tapSwipeLate, early]);
    expect(r.ranked.map((c) => c.quoteId)).toEqual(['early', 'ts-late']);
  });

  it('notes contract terms and missing rate guarantees', () => {
    const contract = q({ ...icPlus, id: 'c', contractMonths: 36, earlyTerminationFeeCents: 49_500, rateGuaranteeUntil: '2027-12-31' });
    const r = compareQuotes([SAMPLE_STATEMENT], noEtf, [contract, icPlus]);
    expect(r.ranked.find((x) => x.quoteId === 'c')!.assumptions).toEqual(
      expect.arrayContaining(['36-month contract; early termination fee $495.00', 'Rates guaranteed until 2027-12-31']),
    );
    expect(r.ranked.find((x) => x.quoteId === 'ic')!.assumptions).toContain('Rates are not guaranteed and may change');
  });
});

describe('ranges for estimated interchange', () => {
  // Tiered statement: same totals, but interchange and brand fees were estimated by the reader.
  const tiered: StatementData = {
    ...SAMPLE_STATEMENT,
    pricingModel: 'tiered',
    lineItems: SAMPLE_STATEMENT.lineItems.map((i) =>
      i.bucket === 'interchange' || i.bucket === 'card_brand' ? { ...i, isEstimate: true } : i,
    ),
  };

  it('gives a ±10% range on the estimated pass-through', () => {
    expect(passThroughRange(tiered, buildBreakdown(tiered))).toEqual({ low: 87_300, high: 106_700 });
    expect(passThroughRange(SAMPLE_STATEMENT, buildBreakdown(SAMPLE_STATEMENT))).toEqual({ low: 97_000, high: 97_000 });
  });

  it('turns interchange-plus quotes into savings ranges and flags ones that may not save', () => {
    const r = compareQuotes([tiered], noEtf, [icPlus]);
    const c = r.ranked[0];
    expect(c.projectedMonthlyCostCents).toEqual({ low: 106_300, high: 125_700 });
    expect(c.monthlySavingsCents).toEqual({ low: 16_795, high: 36_195 });
    expect(c.mayNotSave).toBe(false);
    expect(c.assumptions.some((a) => a.includes('estimated'))).toBe(true);

    // Thin margin: saves on the midpoint, but not at the low end
    const thin = q({ id: 'thin', pricing: { model: 'interchange_plus', markupBps: 60, perTxnCents: 10, monthlyFeeCents: 1000 } });
    // fixed = 30,000 + 10,000 + 1,000 = 41,000 → cost 128,300–147,700 → savings −5,205..14,195
    const t = compareQuotes([tiered], noEtf, [thin]).ranked[0];
    expect(t.mayNotSave).toBe(true);
  });

  it('keeps flat-rate quotes exact, since they do not depend on interchange', () => {
    const r = compareQuotes([tiered], noEtf, [flat]);
    expect(r.ranked[0].projectedMonthlyCostCents).toEqual({ low: 140_000, high: 140_000 });
  });

  it('honors a custom spread', () => {
    const r = compareQuotes([tiered], noEtf, [icPlus], { spreadBps: 0 });
    expect(r.ranked[0].projectedMonthlyCostCents).toEqual({ low: 116_000, high: 116_000 });
  });
});

describe('averageStatements', () => {
  const month2: StatementData = {
    ...SAMPLE_STATEMENT,
    totalVolumeCents: 7_000_000,
    transactionCount: 1400,
    lineItems: [
      ...SAMPLE_STATEMENT.lineItems.filter((i) => i.feeType !== 'statement_fee').map((i) => ({ ...i, amountCents: i.amountCents * 2 })),
      { rawName: 'Annual Fee', amountCents: 9_900, bucket: 'junk' as const },
    ],
  };

  it('returns a single statement unchanged', () => {
    expect(averageStatements([SAMPLE_STATEMENT])).toBe(SAMPLE_STATEMENT);
  });

  it('averages volume, transactions and matching line items; missing months count as zero', () => {
    const avg = averageStatements([SAMPLE_STATEMENT, month2]);
    expect(avg.totalVolumeCents).toBe(6_000_000);
    expect(avg.transactionCount).toBe(1200);
    const by = (name: string) => avg.lineItems.find((i) => i.rawName === name)?.amountCents;
    expect(by('Interchange Charges')).toBe(135_000);
    expect(by('Statement Fee')).toBe(750);
    expect(by('Annual Fee')).toBe(4_950);
  });

  it('marks the pricing model unknown when months disagree', () => {
    expect(averageStatements([SAMPLE_STATEMENT, { ...month2, pricingModel: 'tiered' }]).pricingModel).toBe('unknown');
  });

  it('rejects zero or more than three statements', () => {
    expect(() => averageStatements([])).toThrow();
    expect(() => averageStatements([SAMPLE_STATEMENT, SAMPLE_STATEMENT, SAMPLE_STATEMENT, SAMPLE_STATEMENT])).toThrow();
  });

  it('feeds compareQuotes and records how many statements were used', () => {
    const r = compareQuotes([SAMPLE_STATEMENT, month2], noEtf, [icPlus]);
    expect(r.statementsUsed).toBe(2);
    expect(r.ranked[0].assumptions).toContain('Averages your last 2 statements');
  });
});

describe('compareQuotesEtfUnknown ("Not sure" about an early termination fee)', () => {
  it('compares with no fee and with the typical fee, labeling each assumption', () => {
    const r = compareQuotesEtfUnknown([SAMPLE_STATEMENT], [flat, icPlus]);
    expect(r.assumedFeeCents).toBe(TYPICAL_EARLY_TERMINATION_FEE_CENTS);
    expect(r.withoutFee.ranked[0].switchingCostCents).toBe(0);
    expect(r.withFee.ranked[0].switchingCostCents).toBe(TYPICAL_EARLY_TERMINATION_FEE_CENTS);
    expect(r.withFee.ranked[0].net12MonthSavingsCents.low).toBe(26_495 * 12 - TYPICAL_EARLY_TERMINATION_FEE_CENTS);
    expect(r.withFee.ranked[0].assumptions.some((a) => a.startsWith('Assumes an early termination fee of $495.00'))).toBe(true);
    expect(r.withFee.ranked[0].assumptions).not.toContain('Includes your current early termination fee');
    expect(r.withoutFee.ranked[0].assumptions).toContain('Assumes you can leave your current processor without a fee');
  });

  it('keeps the same order; a large fee can only drop quotes into notBetter', () => {
    const r = compareQuotesEtfUnknown([SAMPLE_STATEMENT], [flat, icPlus], { assumedFeeCents: 100_000 });
    expect(r.withoutFee.ranked.map((c) => c.quoteId)).toEqual(['ic', 'flat']);
    // flat saves 2,495/mo = 29,940/yr, less than a $1,000 fee
    expect(r.withFee.ranked.map((c) => c.quoteId)).toEqual(['ic']);
    expect(r.withFee.notBetter.map((c) => c.quoteId)).toEqual(['flat']);
  });
});
