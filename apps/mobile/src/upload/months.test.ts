import { describe, expect, it } from 'vitest';
import {
  addBlockedReason,
  canAddMonth,
  feeCheckTitle,
  joinDocumentIds,
  MAX_MONTHS,
  monthDetail,
  monthsToRead,
  MONTH_MESSAGES,
  parseDocumentIds,
  readTitle,
  type DraftMonth,
} from './months';
import type { DraftItem } from './pages';

const photo = (id: string): DraftItem => ({
  id,
  source: 'photo',
  file: { uri: `file:///${id}.jpg`, mimeType: 'image/jpeg', width: 1500, height: 2000 },
  facts: { kind: 'jpeg', bytes: 400_000, pages: 1 },
  name: null,
});
const pdf = (id: string, pages: number | null): DraftItem => ({
  id,
  source: 'pdf',
  file: { uri: `file:///${id}.pdf`, mimeType: 'application/pdf' },
  facts: { kind: 'pdf', bytes: 1_000_000, pages },
  name: `${id}.pdf`,
});
const month = (id: string, items: DraftItem[], documentId: string | null = null): DraftMonth => ({ id, items, documentId });

describe('one month is one PDF, or photos', () => {
  it('takes anything into an empty month', () => {
    expect(addBlockedReason([], 'pdf')).toBeNull();
    expect(addBlockedReason([], 'photo')).toBeNull();
  });

  it('takes more photos alongside photos', () => {
    expect(addBlockedReason([photo('a')], 'photo')).toBeNull();
  });

  it('turns away a second PDF, or a PDF after photos', () => {
    expect(addBlockedReason([pdf('a', 3)], 'pdf')).toBe(MONTH_MESSAGES.pdfAfterPages);
    expect(addBlockedReason([photo('a')], 'pdf')).toBe(MONTH_MESSAGES.pdfAfterPages);
  });

  it('turns away photos after a PDF', () => {
    expect(addBlockedReason([pdf('a', 3)], 'photo')).toBe(MONTH_MESSAGES.pagesAfterPdf);
  });
});

describe('monthDetail', () => {
  it('describes a PDF month and a photo month', () => {
    expect(monthDetail([pdf('a', 4)])).toBe('PDF · 4 pages');
    expect(monthDetail([pdf('a', null)])).toBe('PDF');
    expect(monthDetail([photo('a')])).toBe('Photos · 1 page');
    expect(monthDetail([photo('a'), photo('b'), photo('c')])).toBe('Photos · 3 pages');
  });
});

describe('adding months', () => {
  it('offers another month only once the current one is ready, up to three', () => {
    expect(canAddMonth([], [], true)).toBe(false);
    expect(canAddMonth([], [photo('a')], false)).toBe(false);
    expect(canAddMonth([], [photo('a')], true)).toBe(true);
    expect(canAddMonth([month('m1', [pdf('a', 2)])], [photo('b')], true)).toBe(true);
    expect(canAddMonth([month('m1', [pdf('a', 2)]), month('m2', [pdf('b', 2)])], [photo('c')], true)).toBe(false);
    expect(MAX_MONTHS).toBe(3);
  });

  it('reads the months put aside, then the current one if it has pages', () => {
    const aside = [month('m1', [pdf('a', 2)], 'doc-1')];
    expect(monthsToRead(aside, [], 'm2')).toBe(aside);
    expect(monthsToRead(aside, [photo('b')], 'm2').map((m) => [m.id, m.documentId])).toEqual([
      ['m1', 'doc-1'],
      ['m2', null],
    ]);
  });

  it('names the read button by count', () => {
    expect(readTitle(1)).toBe('Read statement');
    expect(readTitle(3)).toBe('Read 3 statements');
  });
});

describe('document ids between screens', () => {
  it('round-trips, ignores blanks and keeps at most three', () => {
    expect(parseDocumentIds(joinDocumentIds(['a', 'b']))).toEqual(['a', 'b']);
    expect(parseDocumentIds(undefined)).toEqual([]);
    expect(parseDocumentIds(' a, ,b ')).toEqual(['a', 'b']);
    expect(parseDocumentIds(['a', 'b,c,d'])).toEqual(['a', 'b', 'c']);
  });
});

describe('feeCheckTitle', () => {
  it('shows the month for one statement and the average for more', () => {
    expect(feeCheckTitle(1, 'October')).toBe('October');
    expect(feeCheckTitle(0, 'October')).toBe('October');
    expect(feeCheckTitle(3, 'October')).toBe('Average of 3 months');
  });
});
