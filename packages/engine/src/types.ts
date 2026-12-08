// All money is integer cents. All rates are basis points (100 bps = 1%).

export type Bucket = 'interchange' | 'card_brand' | 'processor_markup' | 'junk' | 'unknown';
export type PricingModel = 'interchange_plus' | 'tiered' | 'flat_rate' | 'subscription' | 'unknown';

export interface FeeDictionaryEntry {
  alias: string;
  feeType: string;
  bucket: Bucket;
  explanation?: string;
}

export interface LineItem {
  rawName: string;
  amountCents: number;
  feeType?: string;
  bucket?: Bucket;
  isEstimate?: boolean;
}

export interface StatementData {
  totalVolumeCents: number;
  transactionCount: number;
  lineItems: LineItem[];
  pricingModel: PricingModel;
  /** Share of volume by channel, sums to ~1 */
  cardPresentShare?: number;
}

export interface MerchantProfile {
  industry: string;
  monthlyVolumeCents: number;
  channels: Array<'in_person' | 'online' | 'phone' | 'invoice'>;
  equipment: string[];
  earlyTerminationFeeCents: number;
}

/** A partner's pricing, stored as partners.pricing jsonb. */
export type PartnerPricing =
  | { model: 'flat_rate'; cardPresentBps: number; cardNotPresentBps: number; perTxnCents: number; monthlyFeeCents: number }
  | { model: 'interchange_plus'; markupBps: number; perTxnCents: number; monthlyFeeCents: number }
  | { model: 'subscription'; perTxnCents: number; monthlyFeeCents: number };

export interface PartnerEligibility {
  industries?: string[];            // empty/undefined = all
  excludedIndustries?: string[];
  minMonthlyVolumeCents?: number;
  maxMonthlyVolumeCents?: number;
  channels?: MerchantProfile['channels'];
  /** Equipment that works without new hardware */
  compatibleEquipment?: string[];
}

export interface SwitchingCosts {
  setupFeeCents?: number;
  /** Charged only when the merchant's current equipment isn't compatible */
  hardwareCents?: number;
}

export interface Partner {
  id: string;
  name: string;
  isAffiliated: boolean;
  pricing: PartnerPricing;
  eligibility: PartnerEligibility;
  switchingCosts: SwitchingCosts;
  changes?: Record<string, string>;
}

export interface SavingsOption {
  kind: 'partner' | 'stay_and_renegotiate';
  partnerId?: string;
  partnerName: string;
  isAffiliated: boolean;
  rank: number;
  projectedMonthlyCostCents: number;
  monthlySavingsCents: number;
  annualSavingsCents: number;
  switchingCostCents: number;
  netFirstYearSavingsCents: number;
  assumptions: string[];
  junkFeesToRemove?: LineItem[];
}
