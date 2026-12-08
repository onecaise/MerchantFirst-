import { describe, expect, it } from 'vitest';
import { buildBreakdown, classifyFee, classifyLineItems, effectiveRateBps, rankSavingsOptions } from './index';
import type { FeeDictionaryEntry, MerchantProfile, Partner, StatementData } from './types';

const dict: FeeDictionaryEntry[] = [
  { alias: 'PCI Non-Compliance Fee', feeType: 'pci_non_compliance', bucket: 'junk' },
  { alias: 'statement fee', feeType: 'statement_fee', bucket: 'junk' },
  { alias: 'visa assessment', feeType: 'brand_assessment', bucket: 'card_brand' },
];

// $50,000 volume, 1,000 transactions
const statement: StatementData = {
  totalVolumeCents: 5_000_000,
  transactionCount: 1000,
  pricingModel: 'interchange_plus',
  cardPresentShare: 1,
  lineItems: classifyLineItems(
    [
      { rawName: 'Interchange Charges', amountCents: 90_000 },   // $900
      { rawName: 'VISA ASSESSMENT 0.14%', amountCents: 7_000 },  // $70
      { rawName: 'Discount Rate', amountCents: 25_000 },         // $250
      { rawName: 'Transaction Fee', amountCents: 15_000 },       // $150
      { rawName: 'PCI Non-Compliance Fee', amountCents: 3_995 }, // $39.95
      { rawName: 'Statement Fee', amountCents: 1_500 },          // $15
    ],
    dict,
  ),
};

const merchant: MerchantProfile = {
  industry: 'restaurant',
  monthlyVolumeCents: 5_000_000,
  channels: ['in_person'],
  equipment: ['clover_flex'],
  earlyTerminationFeeCents: 0,
};

const partner = (over: Partial<Partner> & Pick<Partner, 'id' | 'pricing'>): Partner => ({
  name: over.id,
  isAffiliated: false,
  eligibility: {},
  switchingCosts: {},
  ...over,
});

describe('classifyFee', () => {
  it('matches dictionary aliases regardless of case and punctuation', () => {
    expect(classifyFee('PCI NON-COMPLIANCE FEE', dict).bucket).toBe('junk');
  });
  it('matches partial names, preferring the longest alias', () => {
    expect(classifyFee('VISA ASSESSMENT 0.14%', dict)).toEqual({ feeType: 'brand_assessment', bucket: 'card_brand' });
  });
  it('falls back to patterns for unseen junk fees', () => {
    expect(classifyFee('Annual Fee', []).bucket).toBe('junk');
    expect(classifyFee('Regulatory Program Fee', []).bucket).toBe('junk');
  });
  it('returns unknown when nothing matches', () => {
    expect(classifyFee('Zebra charge', []).bucket).toBe('unknown');
  });
});

describe('breakdown', () => {
  it('computes buckets, totals and effective rate', () => {
    const b = buildBreakdown(statement);
    expect(b.totalFeesCents).toBe(142_495);
    expect(b.buckets.interchange).toBe(90_000);
    expect(b.buckets.card_brand).toBe(7_000);
    expect(b.buckets.processor_markup).toBe(40_000);
    expect(b.buckets.junk).toBe(5_495);
    expect(b.passThroughCents).toBe(97_000);
    expect(b.effectiveRateBps).toBeCloseTo(284.99, 2); // 2.85%
  });
  it('returns 0 effective rate on zero volume', () => {
    expect(effectiveRateBps(100, 0)).toBe(0);
  });
});

describe('rankSavingsOptions', () => {
  const cheapIcPlus = partner({ id: 'ic-plus', pricing: { model: 'interchange_plus', markupBps: 20, perTxnCents: 8, monthlyFeeCents: 1000 } });
  // cost = 97,000 + 10,000 + 8,000 + 1,000 = 116,000 → saves 26,495/mo

  it('ranks by net first-year savings and includes stay-and-renegotiate', () => {
    const flat = partner({ id: 'flat', pricing: { model: 'flat_rate', cardPresentBps: 260, cardNotPresentBps: 290, perTxnCents: 10, monthlyFeeCents: 0 } });
    // flat cost = 130,000 + 10,000 = 140,000 → saves 2,495/mo
    const { options, noBetterOption } = rankSavingsOptions(statement, merchant, [flat, cheapIcPlus]);
    expect(noBetterOption).toBe(false);
    expect(options.map((o) => o.partnerName)).toEqual(['ic-plus', 'Stay and renegotiate', 'flat']);
    expect(options[0].projectedMonthlyCostCents).toBe(116_000);
    expect(options[0].monthlySavingsCents).toBe(26_495);
    expect(options[1].junkFeesToRemove).toHaveLength(2);
    expect(options.map((o) => o.rank)).toEqual([1, 2, 3]);
  });

  it('does not pad to five when no partner beats current pricing', () => {
    const pricey = partner({ id: 'pricey', pricing: { model: 'flat_rate', cardPresentBps: 350, cardNotPresentBps: 350, perTxnCents: 30, monthlyFeeCents: 0 } });
    const { options, noBetterOption } = rankSavingsOptions(statement, merchant, [pricey]);
    expect(noBetterOption).toBe(true);
    expect(options).toHaveLength(1);
    expect(options[0].kind).toBe('stay_and_renegotiate');
  });

  it('subtracts the early termination fee and hardware costs', () => {
    const withHw = partner({ ...cheapIcPlus, id: 'hw', switchingCosts: { setupFeeCents: 5_000, hardwareCents: 30_000 } });
    const { options } = rankSavingsOptions(statement, { ...merchant, earlyTerminationFeeCents: 49_500 }, [withHw]);
    const o = options.find((x) => x.partnerId === 'hw')!;
    expect(o.switchingCostCents).toBe(84_500);
    expect(o.netFirstYearSavingsCents).toBe(26_495 * 12 - 84_500);
  });

  it('skips hardware cost when current equipment is compatible', () => {
    const compat = partner({ ...cheapIcPlus, id: 'compat', eligibility: { compatibleEquipment: ['clover_flex'] }, switchingCosts: { hardwareCents: 30_000 } });
    const { options } = rankSavingsOptions(statement, merchant, [compat]);
    expect(options.find((x) => x.partnerId === 'compat')!.switchingCostCents).toBe(0);
  });

  it('filters out ineligible partners', () => {
    const retailOnly = partner({ ...cheapIcPlus, id: 'retail', eligibility: { industries: ['retail'] } });
    const { options } = rankSavingsOptions(statement, merchant, [retailOnly]);
    expect(options.some((o) => o.partnerId === 'retail')).toBe(false);
  });

  it('ranks an affiliated partner by the same math, with no boost', () => {
    const tapSwipe = partner({ id: 'tapswipe', isAffiliated: true, pricing: { model: 'interchange_plus', markupBps: 30, perTxnCents: 10, monthlyFeeCents: 1000 } });
    const { options } = rankSavingsOptions(statement, merchant, [tapSwipe, cheapIcPlus]);
    expect(options[0].partnerId).toBe('ic-plus');
    expect(options.find((o) => o.partnerId === 'tapswipe')!.isAffiliated).toBe(true);
  });

  it('never returns more than five options', () => {
    const many = Array.from({ length: 8 }, (_, i) =>
      partner({ id: `p${i}`, pricing: { model: 'interchange_plus', markupBps: 10 + i, perTxnCents: 5, monthlyFeeCents: 0 } }),
    );
    const { options } = rankSavingsOptions(statement, merchant, many);
    expect(options).toHaveLength(5);
    expect(options.some((o) => o.kind === 'stay_and_renegotiate')).toBe(true);
  });
});
