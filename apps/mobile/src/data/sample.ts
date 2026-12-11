import { SAMPLE_STATEMENT, type StatementData, type SubmittedQuote } from '@savings/engine';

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

/**
 * One month's statement by document id. Preview: every document reads as the sample statement.
 * TODO(supabase): load the document's `statement_summaries` + `line_items` (only once its status is `ready`).
 */
export function sampleStatementFor(_documentId: string): StatementData {
  return SAMPLE_STATEMENT;
}

/** Sample statement details shown on screens (Breakdown.png, LineItems.png). Preview only. */
export const sampleStatementInfo = { month: 'October', pages: 4 } as const;

/**
 * The business's state, the only location shared in a quote request (rule 5a: never the address). Preview only.
 * TODO(supabase): from the merchant's business profile.
 */
export const sampleBusiness = { state: 'Florida' } as const;

/**
 * How to get a junk fee removed, by fee type (JunkFee.png). Steps are shown in the sheet; `script`
 * is what "Copy what to say" puts on the clipboard. Will move to fee_dictionary with the backend.
 */
export const junkFeeHelp: Record<string, { steps: string[]; script: string }> = {
  pci_non_compliance: {
    steps: [
      'Ask your processor for the PCI form link',
      'Fill it in. It takes about 15 minutes.',
      'Ask them to refund the last 3 months',
    ],
    script:
      "Hi, I'm being charged a PCI non-compliance fee. Please send me the link to the PCI questionnaire so I can complete it, then remove this fee and refund the last 3 months of it.",
  },
  statement_fee: {
    steps: [
      'Call or message your processor',
      'Ask them to remove the statement fee',
      'Ask for paperless statements if they say it pays for printing',
    ],
    script:
      "Hi, I'm being charged a monthly statement fee. Please remove it from my account. If it covers paper statements, please switch me to paperless.",
  },
};

/** Fallback for junk fees with no specific steps yet. */
export const junkFeeHelpDefault = {
  steps: ['Call or message your processor', 'Name the fee exactly as it prints on your statement', 'Ask them to remove it'],
  script: 'Hi, I see a fee on my statement I did not agree to. Please remove it from my account.',
};
