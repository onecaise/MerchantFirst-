import type { Choice } from '@/components/choice-tile';
import type { Channel, EarlyTermination, Equipment, Industry, Priority, TypicalSale } from '@/state/questions';

/** Answer choices for the 7 business questions (spec v2), worded as in the approved mockups. */
export const INDUSTRIES: Choice<Industry>[] = [
  { value: 'restaurant', label: 'Restaurant', icon: 'fork.knife' },
  { value: 'retail', label: 'Retail shop', icon: 'bag' },
  { value: 'services', label: 'Services', icon: 'wrench.adjustable' },
  { value: 'online_subscription', label: 'Online store', icon: 'cart' },
  { value: 'health_beauty', label: 'Health and beauty', icon: 'heart' },
  { value: 'other', label: 'Something else', icon: 'ellipsis' },
];

export const CHANNELS: Choice<Channel>[] = [
  { value: 'in_person', label: 'In person', icon: 'storefront' },
  { value: 'online', label: 'Online', icon: 'globe' },
  { value: 'phone', label: 'By phone', icon: 'phone' },
  { value: 'invoice', label: 'By invoice', icon: 'doc.text' },
];

export const SALES: Choice<TypicalSale>[] = [
  { value: 'under_25', label: 'Under $25', detail: 'Coffee, quick bites' },
  { value: '25_100', label: '$25 to $100', detail: 'Most restaurants and shops' },
  { value: '100_500', label: '$100 to $500', detail: 'Salons, repairs, retail' },
  { value: 'over_500', label: 'Over $500', detail: 'Contractors, equipment' },
];

export const EQUIPMENT: Choice<Equipment>[] = [
  { value: 'pos', label: 'POS system', icon: 'desktopcomputer' },
  { value: 'terminal', label: 'Card terminal', icon: 'candybarphone' },
  { value: 'online_checkout', label: 'Online checkout', icon: 'globe' },
  { value: 'phone_reader', label: 'Phone card reader', icon: 'iphone' },
];

export const PRIORITIES: Choice<Priority>[] = [
  { value: 'lowest_cost', label: 'Lowest cost', detail: 'Keep the most money each month' },
  { value: 'next_day_funding', label: 'Next-day funding', detail: 'Get paid faster' },
  { value: 'better_pos', label: 'A better POS', detail: 'Upgrade how you ring up sales' },
  { value: 'pass_fees', label: 'Pass fees to customers', detail: 'Surcharge or cash discount. State rules apply.' },
];

export const EARLY_TERMINATION: Choice<EarlyTermination>[] = [
  { value: 'yes', label: 'Yes', detail: "We'll subtract it from your savings" },
  { value: 'no', label: 'No' },
  { value: 'not_sure', label: 'Not sure', detail: "We'll show savings both ways" },
];
