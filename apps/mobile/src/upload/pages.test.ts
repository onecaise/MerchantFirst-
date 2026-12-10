import { describe, expect, it } from 'vitest';
import { addedLabel, checkDraft, itemTitle, moveItem, pageCount, pdfCount, pdfDetail, removeItem, replaceItem, type DraftItem } from './pages';

const photo = (id: string, bytes = 400_000): DraftItem => ({
  id,
  source: 'photo',
  file: { uri: `file:///${id}.jpg`, mimeType: 'image/jpeg', width: 1500, height: 2000 },
  facts: { kind: 'jpeg', bytes, pages: 1 },
  name: null,
});
const pdf = (id: string, pages: number | null, bytes = 1_000_000): DraftItem => ({
  id,
  source: 'pdf',
  file: { uri: `file:///${id}.pdf`, mimeType: 'application/pdf' },
  facts: { kind: 'pdf', bytes, pages },
  name: `${id}.pdf`,
});
const ids = (items: DraftItem[]) => items.map((i) => i.id);

describe('page list', () => {
  const list = [photo('a'), photo('b'), photo('c')];

  it('removes a page', () => {
    expect(ids(removeItem(list, 'b'))).toEqual(['a', 'c']);
  });

  it('moves a page up or down, and ignores moves off either end', () => {
    expect(ids(moveItem(list, 'b', -1))).toEqual(['b', 'a', 'c']);
    expect(ids(moveItem(list, 'b', 1))).toEqual(['a', 'c', 'b']);
    expect(moveItem(list, 'a', -1)).toBe(list);
    expect(moveItem(list, 'c', 1)).toBe(list);
    expect(moveItem(list, 'missing', 1)).toBe(list);
  });

  it('puts a retaken page in the same place', () => {
    expect(ids(replaceItem(list, 'b', photo('b2')))).toEqual(['a', 'b2', 'c']);
  });
});

describe('labels', () => {
  it('counts pages across PDFs and photos', () => {
    expect(addedLabel([photo('a')])).toBe('1 page added');
    expect(addedLabel([pdf('oct', 4), photo('a')])).toBe('5 pages added');
    expect(pageCount([pdf('oct', 4), pdf('nov', 3)])).toBe(7);
    expect(pdfCount([pdf('oct', 4), photo('a'), pdf('nov', 3)])).toBe(2);
  });

  it('says files, not pages, while a PDF could not be counted', () => {
    expect(pageCount([pdf('oct', null), photo('a')])).toBeNull();
    expect(addedLabel([pdf('oct', null), photo('a')])).toBe('2 files added');
  });

  it('titles rows by their page number, or the PDF name', () => {
    const items = [pdf('oct', 4), photo('a'), photo('b')];
    expect(itemTitle(items, 'oct')).toBe('oct.pdf');
    expect(itemTitle(items, 'a')).toBe('Page 5');
    expect(itemTitle(items, 'b')).toBe('Page 6');
    expect(itemTitle([pdf('oct', null), photo('a')], 'a')).toBe('Photo');
    expect(pdfDetail(pdf('oct', 4))).toBe('PDF · 4 pages');
    expect(pdfDetail(pdf('oct', null))).toBe('PDF');
  });
});

describe('checkDraft', () => {
  it('uses the reader’s precheck limits and messages', () => {
    expect(checkDraft([photo('a')])).toEqual({ ok: true });
    expect(checkDraft([])).toMatchObject({ code: 'no_files', reason: 'Add your statement to continue.' });
    expect(checkDraft([pdf('year', 40)])).toMatchObject({ code: 'too_many_pages' });
    expect(checkDraft([pdf('big', 4, 11 * 1024 * 1024)])).toMatchObject({ code: 'too_large' });
  });
});
