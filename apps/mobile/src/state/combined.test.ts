import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { averageStatements, buildBreakdown, SAMPLE_STATEMENT, type StatementData } from '@savings/engine';
import { describe, expect, it } from 'vitest';
import { sampleQuotes } from '../data/sample';
import { analysisSource, averageSaleCents, buildAnalysis, feeByName, quotesFor } from './combined';
import { prefillFromStatement, refreshPrefill, typicalSaleFor } from './prefill';

/** A month that differs from the sample: every amount scaled, plus volume and count changed. */
function month(scalePct: number, extra?: { rawName: string; amountCents: number }): StatementData {
  const lineItems = SAMPLE_STATEMENT.lineItems.map((i) => ({ ...i, amountCents: Math.round((i.amountCents * scalePct) / 100) }));
  if (extra) lineItems.push({ ...SAMPLE_STATEMENT.lineItems.find((i) => i.bucket === 'junk')!, ...extra });
  return {
    ...SAMPLE_STATEMENT,
    lineItems,
    totalVolumeCents: Math.round((SAMPLE_STATEMENT.totalVolumeCents * scalePct) / 100),
    transactionCount: Math.round((SAMPLE_STATEMENT.transactionCount * scalePct) / 100),
    cardPresentShare: scalePct === 100 ? 1 : 0.8,
  };
}

const months = [month(80), month(100, { rawName: 'ANNUAL FEE', amountCents: 9_900 }), month(130)];
const a = buildAnalysis(['d1', 'd2', 'd3'], months, 'October');
const combined = averageStatements(months);

describe('every screen reads the same combined statement', () => {
  it('holds averageStatements() of the month documents', () => {
    expect(a.combined).toEqual(combined);
    expect(a.breakdown).toEqual(buildBreakdown(combined));
    // Not any single month.
    for (const m of months) expect(a.combined.totalVolumeCents).not.toBe(m.totalVolumeCents);
  });

  it('Fee Check: totals and buckets come from the combined breakdown', () => {
    expect(a.breakdown.totalVolumeCents).toBe(combined.totalVolumeCents);
    expect(a.breakdown.totalFeesCents).toBe(combined.lineItems.reduce((s, i) => s + i.amountCents, 0));
  });

  it('All line items: each section sums to the bucket Fee Check shows', () => {
    for (const bucket of ['interchange', 'card_brand', 'processor_markup', 'junk'] as const) {
      const rows = a.combined.lineItems.filter((i) => i.bucket === bucket);
      expect(rows.reduce((s, i) => s + i.amountCents, 0)).toBe(a.breakdown.buckets[bucket]);
    }
    // A fee that is only in one month is averaged over all three.
    expect(a.combined.lineItems.find((i) => i.rawName === 'ANNUAL FEE')?.amountCents).toBe(3_300);
  });

  it('fee sheet: the amount is the combined line item', () => {
    for (const item of a.combined.lineItems) expect(feeByName(a, item.rawName)).toEqual(item);
    expect(feeByName(a, 'ANNUAL FEE')?.amountCents).toBe(3_300);
    expect(feeByName(a, 'NOT ON THE STATEMENT')).toBeUndefined();
    expect(feeByName(a, undefined)).toBeUndefined();
  });

  it('questions: prefilled values come from the combined statement', () => {
    const { answers, prefilled } = prefillFromStatement(a.combined);
    expect(answers.monthlyVolumeCents).toBe(combined.totalVolumeCents);
    expect(answers.typicalSale).toBe(typicalSaleFor(averageSaleCents(combined)!));
    expect(answers.channels).toEqual(['in_person', 'online']);
    expect([...prefilled].sort()).toEqual(['channels', 'monthlyVolumeCents', 'typicalSale']);
  });

  it('Quotes: passes every month, and compares against the same breakdown', () => {
    const { result, withFee } = quotesFor(a, 0, sampleQuotes);
    expect(result.statementsUsed).toBe(3);
    expect(result.breakdown).toEqual(a.breakdown);
    expect(result.currentMonthlyCostCents).toBe(a.breakdown.totalFeesCents);
    expect(result.renegotiate.monthlyCents).toBe(a.breakdown.buckets.junk);
    expect(withFee).toBeUndefined();

    const unsure = quotesFor(a, 'unknown', sampleQuotes);
    expect(unsure.result.breakdown).toEqual(a.breakdown);
    expect(unsure.withFee?.breakdown).toEqual(a.breakdown);
    expect(unsure.assumedFeeCents).toBeGreaterThan(0);
  });

  it('one month is shown as read', () => {
    const one = buildAnalysis(['d1'], [months[0]!], 'October');
    expect(one.combined).toBe(months[0]);
    expect(analysisSource(one)).toBe('your October statement');
    expect(analysisSource(a)).toBe('your last 3 statements');
    expect(analysisSource(a, 'my')).toBe('my last 3 statements');
  });

  it('no screen reads the sample statement directly', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (p.endsWith('.tsx')) files.push(p);
      }
    };
    walk(join(__dirname, '..', 'app'));
    expect(files.length).toBeGreaterThan(5);
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/\bsampleStatement(For)?\b|SAMPLE_STATEMENT|averageStatements|compareQuotes/);
    }
  });
});

describe('refreshPrefill', () => {
  it('follows a new statement but keeps answers the merchant changed', () => {
    const first = prefillFromStatement(months[0]!);
    // The merchant typed their own volume.
    const edited = { answers: { ...first.answers, monthlyVolumeCents: 123_400 }, prefilled: new Set(first.prefilled) };
    edited.prefilled.delete('monthlyVolumeCents');
    const next = refreshPrefill(edited, combined);
    expect(next.answers.monthlyVolumeCents).toBe(123_400);
    expect(next.prefilled.has('monthlyVolumeCents')).toBe(false);
    expect(next.answers.typicalSale).toBe(typicalSaleFor(averageSaleCents(combined)!));
    expect(next.prefilled.has('typicalSale')).toBe(true);
  });

  it('clears a prefilled answer the new statement no longer gives', () => {
    const first = prefillFromStatement(months[0]!);
    const next = refreshPrefill(first, { ...combined, cardPresentShare: undefined });
    expect(next.answers.channels).toEqual([]);
    expect(next.prefilled.has('channels')).toBe(false);
  });
});
