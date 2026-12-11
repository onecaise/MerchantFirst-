import { describe, expect, it } from 'vitest';
import { buildBreakdown } from './breakdown';
import { SAMPLE_STATEMENT } from './sample';
import type { StatementData } from './types';
import { feeCheckVerdict } from './verdict';

describe('feeCheckVerdict', () => {
  it('leads with the yearly cost of junk fees when there are any', () => {
    const b = buildBreakdown(SAMPLE_STATEMENT);
    // $39.95 + $15.00 a month = $54.95 → $659.40 a year
    expect(feeCheckVerdict(b, SAMPLE_STATEMENT.lineItems)).toEqual({ kind: 'junk', yearlyCents: 65_940, estimated: false });
  });

  it('falls back to the monthly processor markup when there are no junk fees', () => {
    const s: StatementData = { ...SAMPLE_STATEMENT, lineItems: SAMPLE_STATEMENT.lineItems.filter((i) => i.bucket !== 'junk') };
    expect(feeCheckVerdict(buildBreakdown(s), s.lineItems)).toEqual({ kind: 'markup', monthlyCents: 40_000, estimated: false });
  });

  it('marks the figure estimated when a line behind it was estimated', () => {
    const s: StatementData = {
      ...SAMPLE_STATEMENT,
      lineItems: SAMPLE_STATEMENT.lineItems.map((i) => (i.bucket === 'junk' ? { ...i, isEstimate: true } : i)),
    };
    expect(feeCheckVerdict(buildBreakdown(s), s.lineItems).estimated).toBe(true);
    const noJunk: StatementData = {
      ...SAMPLE_STATEMENT,
      lineItems: SAMPLE_STATEMENT.lineItems
        .filter((i) => i.bucket !== 'junk')
        .map((i) => (i.feeType === 'discount_rate' ? { ...i, isEstimate: true } : i)),
    };
    expect(feeCheckVerdict(buildBreakdown(noJunk), noJunk.lineItems)).toMatchObject({ kind: 'markup', estimated: true });
  });
});
