import { checkUpload, type UploadCheck, type UploadFacts } from '@savings/reader/rules';
import type { UploadFile } from './prepare-photo';

/**
 * The statement being put together on the Upload screen: PDFs and photographed pages, in the order they'll be
 * read. Pure functions only (no React Native), so they're unit-tested.
 */

/** "Choose a PDF": one per month, up to three months (spec: up to 3 statements). */
export const MAX_PDFS = 3;

export interface DraftItem {
  id: string;
  source: 'pdf' | 'photo';
  /** What gets uploaded: the PDF as it is, or the photo after JPEG conversion. */
  file: UploadFile;
  /** For the app-side precheck. */
  facts: UploadFacts;
  /** The PDF's file name. Photos have none. */
  name: string | null;
}

let nextId = 0;
export function draftId(): string {
  nextId += 1;
  return `${Date.now().toString(36)}-${nextId}`;
}

export function removeItem(items: DraftItem[], id: string): DraftItem[] {
  return items.filter((i) => i.id !== id);
}

/** Moves an item one place up (-1) or down (+1). Out of range does nothing. */
export function moveItem(items: DraftItem[], id: string, delta: -1 | 1): DraftItem[] {
  const from = items.findIndex((i) => i.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= items.length) return items;
  const next = items.slice();
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** Puts a retaken page where the old one was. */
export function replaceItem(items: DraftItem[], id: string, item: DraftItem): DraftItem[] {
  return items.map((i) => (i.id === id ? item : i));
}

export function pdfCount(items: DraftItem[]): number {
  return items.filter((i) => i.source === 'pdf').length;
}

/** Total pages, or null while a PDF's page count is unknown. */
export function pageCount(items: DraftItem[]): number | null {
  let pages = 0;
  for (const item of items) {
    if (item.source === 'photo') pages += 1;
    else if (item.facts.pages === null) return null;
    else pages += item.facts.pages;
  }
  return pages;
}

/** "2 pages added", or "2 files added" when a PDF's pages couldn't be counted. */
export function addedLabel(items: DraftItem[]): string {
  const pages = pageCount(items);
  if (pages === null) return `${items.length} ${items.length === 1 ? 'file' : 'files'} added`;
  return `${pages} ${pages === 1 ? 'page' : 'pages'} added`;
}

/** Title of a row in the page list: a PDF's file name, or "Page 3" for a photo ("Photo" after an uncounted PDF). */
export function itemTitle(items: DraftItem[], id: string): string {
  let page = 1;
  for (const item of items) {
    if (item.id === id) {
      if (item.source === 'pdf') return item.name ?? 'PDF';
      return page > 0 ? `Page ${page}` : 'Photo';
    }
    const pages = item.source === 'photo' ? 1 : item.facts.pages;
    page = pages === null || page === 0 ? 0 : page + pages;
  }
  return '';
}

/** Under a PDF's name: "PDF · 4 pages". */
export function pdfDetail(item: DraftItem): string {
  const pages = item.facts.pages;
  return pages === null ? 'PDF' : `PDF · ${pages} ${pages === 1 ? 'page' : 'pages'}`;
}

/** The app-side precheck. The server checks everything again. */
export function checkDraft(items: DraftItem[]): UploadCheck {
  return checkUpload(items.map((i) => i.facts));
}
