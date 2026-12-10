import { MAX_STATEMENTS } from '@savings/engine';
import { pageCount, pdfDetail, type DraftItem } from './pages';

/**
 * Months on the Upload screen. One month is one document: a single PDF, or a set of photographed pages. Each is
 * uploaded, limited (10 MB, 12 pages) and read on its own, and counts as one read. Up to three months; Fee Check
 * averages them. Pure functions only, so they're unit-tested.
 */

export const MAX_MONTHS = MAX_STATEMENTS;

/** A month that's been put aside with "Add another month". `documentId` is set once it's uploaded. */
export interface DraftMonth {
  id: string;
  items: DraftItem[];
  documentId: string | null;
}

export const MONTH_MESSAGES = {
  pdfAfterPages: 'Each PDF is one month. To add this one, tap "Add another month" first.',
  pagesAfterPdf: 'This month is already a PDF. To add photos, tap "Add another month" first.',
} as const;

/** Why a PDF or photo can't go into the month being added, or null if it can. A month is one PDF, or photos. */
export function addBlockedReason(items: DraftItem[], source: DraftItem['source']): string | null {
  if (items.length === 0) return null;
  if (source === 'pdf') return MONTH_MESSAGES.pdfAfterPages;
  return items.some((i) => i.source === 'pdf') ? MONTH_MESSAGES.pagesAfterPdf : null;
}

/** Under a month's title: "PDF · 4 pages", or "Photos · 3 pages". */
export function monthDetail(items: DraftItem[]): string {
  const [first] = items;
  if (items.length === 1 && first?.source === 'pdf') return pdfDetail(first);
  const pages = pageCount(items) ?? items.length;
  return `Photos · ${pages} ${pages === 1 ? 'page' : 'pages'}`;
}

/** "Add another month (optional)" shows once the month being added is ready, while there's room for another. */
export function canAddMonth(months: DraftMonth[], current: DraftItem[], currentOk: boolean): boolean {
  return current.length > 0 && currentOk && months.length + 1 < MAX_MONTHS;
}

/** Everything "Read" sends: the months put aside, then the one being added (if it has pages). */
export function monthsToRead(months: DraftMonth[], current: DraftItem[], currentId: string): DraftMonth[] {
  return current.length > 0 ? [...months, { id: currentId, items: current, documentId: null }] : months;
}

/** "Read statement", or "Read 3 statements". */
export function readTitle(count: number): string {
  return count > 1 ? `Read ${count} statements` : 'Read statement';
}

/** Document ids travel between screens as one comma-separated route param. */
export function joinDocumentIds(ids: string[]): string {
  return ids.join(',');
}

export function parseDocumentIds(param: string | string[] | undefined): string[] {
  const raw = Array.isArray(param) ? param.join(',') : (param ?? '');
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, MAX_MONTHS);
}

/** Fee Check's header: the statement's month, or "Average of 3 months". */
export function feeCheckTitle(monthCount: number, month: string): string {
  return monthCount > 1 ? `Average of ${monthCount} months` : month;
}
