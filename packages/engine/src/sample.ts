import type { StatementData } from './types';

/**
 * Sample statement for screens, previews and tests: $50,000 volume, 1,000 transactions,
 * $1,424.95 in fees (2.85% effective rate). Not a real merchant.
 */
export const SAMPLE_STATEMENT: StatementData = {
  totalVolumeCents: 5_000_000,
  transactionCount: 1000,
  pricingModel: 'interchange_plus',
  cardPresentShare: 1,
  lineItems: [
    { rawName: 'Interchange Charges', amountCents: 90_000, feeType: 'interchange', bucket: 'interchange' },
    { rawName: 'Visa Assessment 0.14%', amountCents: 7_000, feeType: 'brand_assessment', bucket: 'card_brand' },
    { rawName: 'Discount Rate', amountCents: 25_000, feeType: 'discount_rate', bucket: 'processor_markup' },
    { rawName: 'Transaction Fee', amountCents: 15_000, feeType: 'transaction_fee', bucket: 'processor_markup' },
    { rawName: 'PCI Non-Compliance Fee', amountCents: 3_995, feeType: 'pci_non_compliance', bucket: 'junk' },
    { rawName: 'Statement Fee', amountCents: 1_500, feeType: 'statement_fee', bucket: 'junk' },
  ],
};

/** Plain-language explanations shown on the Fee Check line items (mirrors fee_dictionary seed). */
export const SAMPLE_EXPLANATIONS: Record<string, string> = {
  interchange: 'Set by Visa and Mastercard and paid to the card-issuing bank. Every processor passes this through.',
  brand_assessment: 'A small fee the card networks charge on every sale. Same at every processor.',
  discount_rate: "Your processor's own percentage on each sale. This is the part you can negotiate.",
  transaction_fee: "Your processor's flat charge per sale. Negotiable.",
  pci_non_compliance: 'A penalty for not filing a yearly security questionnaire. Often removed once you file it.',
  statement_fee: 'A charge just for sending you this statement. Ask to have it removed.',
};
