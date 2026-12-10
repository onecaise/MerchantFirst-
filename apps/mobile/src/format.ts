import type { Range } from '@savings/engine';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/** $1,424.95 */
export const money = (cents: number) => usd.format(cents / 100);
/** $17,094 — for large, rounded figures */
export const money0 = (cents: number) => usd0.format(Math.round(cents / 100));
/** 2.85% */
export const percent = (bps: number) => `${(bps / 100).toFixed(2)}%`;
/**
 * Parse what someone typed as dollars ("1,250", "295.5", "$495.00") into integer cents, without floats.
 * Returns undefined when there's nothing usable.
 */
export function parseDollarsToCents(input: string): number | undefined {
  const clean = input.replace(/[$,\s]/g, '');
  const m = /^(\d*)(?:\.(\d{0,2}))?$/.exec(clean);
  if (!m || (!m[1] && !m[2])) return undefined;
  const dollars = m[1] ? parseInt(m[1], 10) : 0;
  const cents = m[2] ? parseInt(m[2].padEnd(2, '0'), 10) : 0;
  return dollars * 100 + cents;
}

/** Whole dollars with thousands separators and no symbol, for editable fields: 50000_00 → "50,000" */
export const dollarsInput = (cents: number) => Math.floor(cents / 100).toLocaleString('en-US');

/** $1,200–$1,500, or one figure when the range is exact */
export const moneyRange = (r: Range, round = true) => {
  const f = round ? money0 : money;
  return r.low === r.high ? f(r.low) : `${f(r.low)}–${f(r.high)}`;
};

/** Drop ".00" on whole-dollar amounts: $900, but $54.95 (Breakdown.png fee cards). */
export const moneyTrim = (cents: number) => (cents % 100 === 0 ? money0(cents) : money(cents));
