import { SAMPLE_STATEMENT, type SubmittedQuote } from '@savings/engine';

/**
 * Preview data until Supabase is connected. Processor names are placeholders, not real partners;
 * Tap Swipe's sample pricing is illustrative only.
 */
export const sampleStatement = SAMPLE_STATEMENT;

export const sampleQuotes: SubmittedQuote[] = [
  {
    id: 'q-tapswipe', partnerId: 'tapswipe', partnerName: 'Tap Swipe', isAffiliated: true,
    pricing: { model: 'interchange_plus', markupBps: 25, perTxnCents: 10, monthlyFeeCents: 995 },
    setupFeeCents: 0, equipmentCostCents: 0, contractMonths: 0, earlyTerminationFeeCents: 0,
    fundingSpeed: 'next_day', rateGuaranteeUntil: '2027-12-31', submittedAt: '2026-12-10T15:00:00Z',
  },
  {
    id: 'q-a', partnerId: 'sample-a', partnerName: 'Sample Processor A', isAffiliated: false,
    pricing: { model: 'interchange_plus', markupBps: 20, perTxnCents: 8, monthlyFeeCents: 1500 },
    setupFeeCents: 0, equipmentCostCents: 29_900, contractMonths: 24, earlyTerminationFeeCents: 29_500,
    fundingSpeed: 'two_day', submittedAt: '2026-12-10T16:00:00Z',
  },
  {
    id: 'q-b', partnerId: 'sample-b', partnerName: 'Sample Processor B', isAffiliated: false,
    pricing: { model: 'flat_rate', cardPresentBps: 275, cardNotPresentBps: 299, perTxnCents: 15, monthlyFeeCents: 0 },
    setupFeeCents: 0, equipmentCostCents: 0, contractMonths: 0, earlyTerminationFeeCents: 0,
    fundingSpeed: 'next_day', submittedAt: '2026-12-10T17:00:00Z',
  },
];

export const fundingLabel: Record<string, string> = { same_day: 'Same-day funding', next_day: 'Next-day funding', two_day: 'Two-day funding' };
