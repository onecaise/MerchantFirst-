import { buildBreakdown, type Breakdown } from './breakdown';
import { averageStatements } from './multi';
import { DEFAULT_ESTIMATE_SPREAD_BPS, mid, passThroughIsEstimated, passThroughRange, type Range } from './ranges';
import type { LineItem, MerchantProfile, PartnerPricing, StatementData } from './types';

/** A quote a partner submitted in the standard format (DB table `quotes`). */
export interface SubmittedQuote {
  id: string;
  partnerId: string;
  partnerName: string;
  isAffiliated: boolean;
  /** Rates, per-transaction and monthly fees. monthlyFeeCents here covers every recurring monthly fee. */
  pricing: PartnerPricing;
  setupFeeCents: number;
  equipmentCostCents: number;
  contractMonths: number;
  earlyTerminationFeeCents: number;
  fundingSpeed?: string;
  rateGuaranteeUntil?: string; // ISO date
  submittedAt: string; // ISO timestamp, used only as a last tie-break
}

export interface QuoteComparison {
  quoteId: string;
  partnerId: string;
  partnerName: string;
  isAffiliated: boolean;
  rank: number;
  projectedMonthlyCostCents: Range;
  monthlySavingsCents: Range;
  /** Setup + equipment + the merchant's current early termination fee */
  switchingCostCents: number;
  /** 12 × monthly savings − switching costs. Ranking uses the midpoint. */
  net12MonthSavingsCents: Range;
  /** Low end of the range doesn't save money: show "may not save" instead of a firm number */
  mayNotSave: boolean;
  assumptions: string[];
}

export interface QuoteResult {
  breakdown: Breakdown;
  currentMonthlyCostCents: number;
  /** Quotes that save money on the 12-month midpoint, best first. Never padded. */
  ranked: QuoteComparison[];
  /** Quotes that cost the same or more. Shown under "Didn't beat your current pricing". */
  notBetter: QuoteComparison[];
  /** True when no quote saves money: the app shows the renegotiation script instead. */
  noBetterOption: boolean;
  /** Junk fees the merchant can ask their current processor to remove. */
  renegotiate: { junkFees: LineItem[]; monthlyCents: number };
  statementsUsed: number;
}

/** Projected monthly cost of the merchant's real volume on a quote's pricing, as a range. */
export function projectQuoteCost(
  pricing: PartnerPricing,
  statement: StatementData,
  breakdown: Breakdown,
  spreadBps = DEFAULT_ESTIMATE_SPREAD_BPS,
): { cost: Range; assumptions: string[] } {
  const vol = statement.totalVolumeCents;
  const txns = statement.transactionCount;
  const assumptions = [`Uses your average monthly volume and ${txns} transactions`];
  switch (pricing.model) {
    case 'flat_rate': {
      const cp = statement.cardPresentShare ?? 1;
      if (statement.cardPresentShare == null) assumptions.push('Assumes all sales are card-present');
      const pct = (vol * cp * pricing.cardPresentBps + vol * (1 - cp) * pricing.cardNotPresentBps) / 10000;
      const c = Math.round(pct + txns * pricing.perTxnCents + pricing.monthlyFeeCents);
      return { cost: { low: c, high: c }, assumptions };
    }
    case 'interchange_plus':
    case 'subscription': {
      const pass = passThroughRange(statement, breakdown, spreadBps);
      if (passThroughIsEstimated(statement))
        assumptions.push('Interchange is estimated from your card mix and business type, so this is a range');
      const markup = pricing.model === 'interchange_plus' ? (vol * pricing.markupBps) / 10000 : 0;
      const fixed = Math.round(markup + txns * pricing.perTxnCents + pricing.monthlyFeeCents);
      return { cost: { low: pass.low + fixed, high: pass.high + fixed }, assumptions };
    }
  }
}

/**
 * Compare partner quotes against the merchant's own statement(s).
 * Rules (spec v2 "Processing quotes"):
 *  - rank by 12-month net savings (midpoint), after setup, equipment and the current early termination fee
 *  - Tap Swipe is ranked by the same math and only flagged; ties break by submission time, never by affiliation
 *  - never pad the list; when nothing saves, say so and offer the renegotiation script
 */
export function compareQuotes(
  statements: StatementData[],
  merchant: Pick<MerchantProfile, 'earlyTerminationFeeCents'>,
  quotes: SubmittedQuote[],
  opts: { spreadBps?: number } = {},
): QuoteResult {
  const statement = averageStatements(statements);
  const breakdown = buildBreakdown(statement);
  const current = breakdown.totalFeesCents;

  const compared = quotes.map((q): QuoteComparison => {
    const { cost, assumptions } = projectQuoteCost(q.pricing, statement, breakdown, opts.spreadBps);
    const switching = q.setupFeeCents + q.equipmentCostCents + merchant.earlyTerminationFeeCents;
    // Higher cost → lower savings, so the range flips.
    const monthly: Range = { low: current - cost.high, high: current - cost.low };
    const net: Range = { low: monthly.low * 12 - switching, high: monthly.high * 12 - switching };
    if (statements.length > 1) assumptions.push(`Averages your last ${statements.length} statements`);
    if (merchant.earlyTerminationFeeCents > 0) assumptions.push('Includes your current early termination fee');
    if (q.contractMonths > 0)
      assumptions.push(`${q.contractMonths}-month contract; early termination fee $${(q.earlyTerminationFeeCents / 100).toFixed(2)}`);
    if (q.rateGuaranteeUntil) assumptions.push(`Rates guaranteed until ${q.rateGuaranteeUntil}`);
    else assumptions.push('Rates are not guaranteed and may change');
    return {
      quoteId: q.id,
      partnerId: q.partnerId,
      partnerName: q.partnerName,
      isAffiliated: q.isAffiliated,
      rank: 0,
      projectedMonthlyCostCents: cost,
      monthlySavingsCents: monthly,
      switchingCostCents: switching,
      net12MonthSavingsCents: net,
      mayNotSave: net.low <= 0,
      assumptions,
    };
  });

  const submitted = new Map(quotes.map((q) => [q.id, q.submittedAt]));
  const byNet = (a: QuoteComparison, b: QuoteComparison) =>
    mid(b.net12MonthSavingsCents) - mid(a.net12MonthSavingsCents) ||
    (submitted.get(a.quoteId) ?? '').localeCompare(submitted.get(b.quoteId) ?? '');

  const ranked = compared
    .filter((c) => mid(c.net12MonthSavingsCents) > 0)
    .sort(byNet)
    .map((c, i) => ({ ...c, rank: i + 1 }));
  const notBetter = compared.filter((c) => mid(c.net12MonthSavingsCents) <= 0).sort(byNet);

  return {
    breakdown,
    currentMonthlyCostCents: current,
    ranked,
    notBetter,
    noBetterOption: ranked.length === 0,
    renegotiate: {
      junkFees: breakdown.junkFees,
      monthlyCents: breakdown.junkFees.reduce((s, i) => s + i.amountCents, 0),
    },
    statementsUsed: statements.length,
  };
}

/**
 * Stand-in early termination fee when the merchant answers "Not sure" (spec v2, question 7).
 * Placeholder for a common contract figure; confirm against Phase 0 statements and partner data.
 */
export const TYPICAL_EARLY_TERMINATION_FEE_CENTS = 49_500;

/**
 * "Not sure" about an early termination fee: compare both ways so the merchant sees each outcome.
 * The fee adds the same switching cost to every quote, so it can drop quotes out of `ranked`
 * but never reorders the ones that remain.
 */
export function compareQuotesEtfUnknown(
  statements: StatementData[],
  quotes: SubmittedQuote[],
  opts: { spreadBps?: number; assumedFeeCents?: number } = {},
): { withoutFee: QuoteResult; withFee: QuoteResult; assumedFeeCents: number } {
  const assumedFeeCents = opts.assumedFeeCents ?? TYPICAL_EARLY_TERMINATION_FEE_CENTS;
  const withoutFee = compareQuotes(statements, { earlyTerminationFeeCents: 0 }, quotes, opts);
  const withFee = compareQuotes(statements, { earlyTerminationFeeCents: assumedFeeCents }, quotes, opts);
  const note = `Assumes an early termination fee of $${(assumedFeeCents / 100).toFixed(2)} because you weren't sure. Check your contract for the real amount`;
  for (const c of [...withFee.ranked, ...withFee.notBetter]) {
    c.assumptions = c.assumptions.map((a) => (a === 'Includes your current early termination fee' ? note : a));
  }
  for (const c of [...withoutFee.ranked, ...withoutFee.notBetter]) {
    c.assumptions.push("Assumes you can leave your current processor without a fee");
  }
  return { withoutFee, withFee, assumedFeeCents };
}
