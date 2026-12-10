import type { Choice } from '@/components/choice-tile';
import type { Channel, EarlyTermination, Equipment, Industry, Priority, TypicalSale } from '@/state/questions';

/** Answer choices for the 7 business questions (spec v2). Shared by the question and consent screens. */
export const INDUSTRIES: Choice<Industry>[] = [
  { value: 'restaurant', label: 'Restaurant & food', icon: 'fork.knife' },
  { value: 'retail', label: 'Retail', icon: 'bag' },
  { value: 'services', label: 'Services', icon: 'wrench.and.screwdriver' },
  { value: 'health_beauty', label: 'Health & beauty', icon: 'heart' },
  { value: 'online_subscription', label: 'Online & subscription', icon: 'repeat' },
  { value: 'other', label: 'Other', icon: 'ellipsis.circle' },
];

export const CHANNELS: Choice<Channel>[] = [
  { value: 'in_person', label: 'In person', icon: 'storefront' },
  { value: 'online', label: 'Online', icon: 'globe' },
  { value: 'phone', label: 'Phone', icon: 'phone' },
  { value: 'invoice', label: 'Invoice', icon: 'doc.text' },
];

export const SALES: Choice<TypicalSale>[] = [
  { value: 'under_25', label: 'Under $25' },
  { value: '25_100', label: '$25–$100' },
  { value: '100_500', label: '$100–$500' },
  { value: 'over_500', label: 'Over $500' },
];

export const EQUIPMENT: Choice<Equipment>[] = [
  { value: 'pos', label: 'POS system', icon: 'desktopcomputer' },
  { value: 'terminal', label: 'Card terminal', icon: 'creditcard' },
  { value: 'online_checkout', label: 'Online checkout', icon: 'cart' },
  { value: 'phone_reader', label: 'Phone reader', icon: 'iphone' },
];

export const PRIORITIES: Choice<Priority>[] = [
  { value: 'lowest_cost', label: 'Lowest cost', detail: 'Pay the least each month', icon: 'arrow.down.circle' },
  { value: 'next_day_funding', label: 'Next-day funding', detail: 'Money in your bank the next business day', icon: 'banknote' },
  { value: 'better_pos', label: 'Better POS', detail: 'A newer system for taking payments', icon: 'desktopcomputer' },
  { value: 'pass_fees', label: 'Pass fees to customers', detail: 'A surcharge or cash discount, where your state allows it', icon: 'arrow.uturn.right.circle' },
];

export const EARLY_TERMINATION: Choice<EarlyTermination>[] = [
  { value: 'yes', label: 'Yes', detail: 'You pay a fee to leave before the contract ends', icon: 'doc.badge.clock' },
  { value: 'no', label: 'No', detail: 'You can leave any time without a fee', icon: 'checkmark.seal' },
  { value: 'not_sure', label: 'Not sure', detail: "We'll show your results both ways", icon: 'questionmark.circle' },
];

