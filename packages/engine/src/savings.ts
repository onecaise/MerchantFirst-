import { buildBreakdown, type Breakdown } from './breakdown';
import type { MerchantProfile, Partner, SavingsOption, StatementData } from './types';

export const ENGINE_VERSION = '0.2.0';
export const MAX_OPTIONS = 5;

/** Whether a partner can serve this merchant at all. */
export function isEligible(partner: Partner, merchant: MerchantProfile): boolean {
  const e = partner.eligibility;
  if (e.industries?.length && !e.industries.includes(merchant.industry)) return false;
  if (e.excludedIndustries?.includes(merchant.industry)) return false;
  if (e.minMonthlyVolumeCents != null && merchant.monthlyVolumeCents < e.minMonthlyVolumeCents) return false;
  if (e.maxMonthlyVolumeCents != null && merchant.monthlyVolumeCents > e.maxMonthlyVolumeCents) return false;
  if (e.channels?.length && !merchant.channels.every((c) => e.channels!.includes(c))) return false;
  return true;
}

function needsNewHardware(partner: Partner, merchant: MerchantProfile): boolean {
  const compatible = partner.eligibility.compatibleEquipment;
  if (!compatible?.length) return true;
  return !merchant.equipment.some((eq) => compatible.includes(eq));
}

/** Monthly cost of this merchant's real volume on the partner's pricing. */
export function projectMonthlyCost(
  partner: Partner,
  statement: StatementData,
  breakdown: Breakdown,
): { costCents: number; assumptions: string[] } {
  const p = partner.pricing;
  const vol = statement.totalVolumeCents;
  const txns = statement.transactionCount;
  const assumptions = [
    `Uses this statement's volume and ${txns} transactions`,
    `${partner.name} pricing as last updated in the partner admin panel`,
  ];
  switch (p.model) {
    case 'flat_rate': {
      const cp = statement.cardPresentShare ?? 1;
      if (statement.cardPresentShare == null) assumptions.push('Assumes all sales are card-present');
      const pct = (vol * cp * p.cardPresentBps + vol * (1 - cp) * p.cardNotPresentBps) / 10000;
      return { costCents: Math.round(pct + txns * p.perTxnCents + p.monthlyFeeCents), assumptions };
    }
    case 'interchange_plus':
    case 'subscription': {
      // Pass-through costs (interchange + brand fees) are the same at any processor.
      if (statement.lineItems.some((i) => i.isEstimate && (i.bucket === 'interchange' || i.bucket === 'card_brand')))
        assumptions.push('Interchange is estimated from card mix and business type (statement used tiered pricing)');
      const markup = p.model === 'interchange_plus' ? (vol * p.markupBps) / 10000 : 0;
      return {
        costCents: Math.round(breakdown.passThroughCents + markup + txns * p.perTxnCents + p.monthlyFeeCents),
        assumptions,
      };
    }
  }
}

/**
 * @deprecated Spec v1. Spec v2 ranks real partner quotes with `compareQuotes` (quotes.ts).
 * Kept only for rate guidance until the quotes flow is live; do not build new screens on it.
 *
 * Rank partners by net first-year savings and return up to five.
 * Rules from the spec: never pad to five; always include "stay and renegotiate" when junk fees exist;
 * affiliated partners (Tap Swipe) are ranked by the same math and flagged, never boosted.
 */
export function rankSavingsOptions(
  statement: StatementData,
  merchant: MerchantProfile,
  partners: Partner[],
): { options: SavingsOption[]; noBetterOption: boolean; breakdown: Breakdown } {
  const breakdown = buildBreakdown(statement);
  const current = breakdown.totalFeesCents;

  const partnerOptions: SavingsOption[] = partners
    .filter((p) => isEligible(p, merchant))
    .map((p) => {
      const { costCents, assumptions } = projectMonthlyCost(p, statement, breakdown);
      const switching =
        (p.switchingCosts.setupFeeCents ?? 0) +
        (needsNewHardware(p, merchant) ? (p.switchingCosts.hardwareCents ?? 0) : 0) +
        merchant.earlyTerminationFeeCents;
      const monthly = current - costCents;
      return {
        kind: 'partner' as const,
        partnerId: p.id,
        partnerName: p.name,
        isAffiliated: p.isAffiliated,
        rank: 0,
        projectedMonthlyCostCents: costCents,
        monthlySavingsCents: monthly,
        annualSavingsCents: monthly * 12,
        switchingCostCents: switching,
        netFirstYearSavingsCents: monthly * 12 - switching,
        assumptions,
      };
    })
    .filter((o) => o.netFirstYearSavingsCents > 0)
    .sort((a, b) => b.netFirstYearSavingsCents - a.netFirstYearSavingsCents);

  const options: SavingsOption[] = [];
  const junkMonthly = breakdown.junkFees.reduce((s, i) => s + i.amountCents, 0);
  if (junkMonthly > 0) {
    options.push({
      kind: 'stay_and_renegotiate',
      partnerName: 'Stay and renegotiate',
      isAffiliated: false,
      rank: 0,
      projectedMonthlyCostCents: current - junkMonthly,
      monthlySavingsCents: junkMonthly,
      annualSavingsCents: junkMonthly * 12,
      switchingCostCents: 0,
      netFirstYearSavingsCents: junkMonthly * 12,
      assumptions: ['Assumes your current processor agrees to remove every listed junk fee'],
      junkFeesToRemove: breakdown.junkFees,
    });
  }

  const slots = MAX_OPTIONS - options.length;
  const merged = [...partnerOptions.slice(0, slots), ...options]
    .sort((a, b) => b.netFirstYearSavingsCents - a.netFirstYearSavingsCents)
    .map((o, i) => ({ ...o, rank: i + 1 }));

  return { options: merged, noBetterOption: partnerOptions.length === 0, breakdown };
}
