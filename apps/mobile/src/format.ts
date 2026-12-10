import type { Range } from '@savings/engine';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/** $1,424.95 */
export const money = (cents: number) => usd.format(cents / 100);
/** $17,094 — for large, rounded figures */
export const money0 = (cents: number) => usd0.format(Math.round(cents / 100));
/** 2.85% */
export const percent = (bps: number) => `${(bps / 100).toFixed(2)}%`;
/** $1,200–$1,500, or one figure when the range is exact */
export const moneyRange = (r: Range, round = true) => {
  const f = round ? money0 : money;
  return r.low === r.high ? f(r.low) : `${f(r.low)}–${f(r.high)}`;
};
