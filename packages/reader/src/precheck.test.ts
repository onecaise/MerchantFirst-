import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  countStatementKeywords,
  detectKind,
  PRECHECK_LIMITS,
  PRECHECK_MESSAGES,
  precheckStatement,
  sha256Hex,
} from './precheck';

/** A real PDF with the given text on each page (text layer, like a processor's download). */
async function pdfWith(pages: string[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const text of pages) {
    const page = doc.addPage([612, 792]);
    text.split('\n').forEach((line, i) => page.drawText(line, { x: 40, y: 740 - i * 16, size: 11, font }));
  }
  return doc.save();
}

/** A PDF with pages but no text, like a scan. */
async function blankPdf(pageCount: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) doc.addPage([612, 792]);
  return doc.save();
}

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);
const HEIC = new Uint8Array([0, 0, 0, 0x18, ...new TextEncoder().encode('ftypheic'), 0, 0, 0, 0]);

const STATEMENT_TEXT = [
  'MERCHANT STATEMENT  October 2026',
  'Summary of card sales by card type: Visa, Mastercard, Discover, Amex',
  'Batch deposits and settlement detail for the period',
  'Interchange charges, assessments and discount rate fees are itemized below',
  'Total fees charged this month are shown at the end of this statement',
].join('\n');

const RECIPE_TEXT = [
  'Grandma\'s banana bread',
  'Mash three ripe bananas, stir in melted butter and a cup of sugar.',
  'Add one egg, a teaspoon of vanilla, baking soda and a pinch of salt.',
  'Mix in flour, pour into a loaf pan and bake for an hour at 350 degrees.',
].join('\n');

describe('detectKind', () => {
  it('reads the file type from its bytes, not its name', () => {
    expect(detectKind(new TextEncoder().encode('%PDF-1.7\n'))).toBe('pdf');
    expect(detectKind(JPEG)).toBe('jpeg');
    expect(detectKind(PNG)).toBe('png');
    expect(detectKind(HEIC)).toBe('heic');
    expect(detectKind(new TextEncoder().encode('PK\u0003\u0004 a zip file'))).toBeNull();
    expect(detectKind(new TextEncoder().encode('<html>'))).toBeNull();
    expect(detectKind(new Uint8Array([0, 0, 0, 0x18, ...new TextEncoder().encode('ftypmp42')]))).toBeNull(); // MP4 video
  });
});

describe('statement keywords', () => {
  it('counts different keywords, case-insensitively, with common spellings', () => {
    expect(countStatementKeywords('MasterCard and VISA')).toBe(2);
    expect(countStatementKeywords('Master Card, American Express, chargebacks')).toBe(3);
    expect(countStatementKeywords('visa visa visa')).toBe(1);
    expect(countStatementKeywords('advisable discovery')).toBe(0); // whole words only
  });
});

describe('sha256Hex', () => {
  it('matches the standard SHA-256', async () => {
    expect(await sha256Hex(new TextEncoder().encode('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('precheckStatement', () => {
  it('passes a text PDF with statement keywords', async () => {
    const result = await precheckStatement([await pdfWith([STATEMENT_TEXT, 'Fee detail page'])]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.reason).toBeNull();
    expect(result.pages).toBe(2);
    expect(result.keywordCheck).toBe('passed');
    expect(result.keywordsFound).toBeGreaterThanOrEqual(PRECHECK_LIMITS.minKeywords);
    expect(result.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(result.files).toEqual([{ kind: 'pdf', pages: 2, hash: result.hash }]);
  });

  it("rejects a text PDF that isn't a statement, with a reason the app can show", async () => {
    const result = await precheckStatement([await pdfWith([RECIPE_TEXT])]);
    expect(result).toMatchObject({ ok: false, code: 'not_a_statement', reason: "This doesn't look like a card processing statement." });
    expect(result.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('rejects a PDF with only one keyword', async () => {
    const oneKeyword = `${RECIPE_TEXT}\nPaid with Visa at the farmers market on Saturday morning.`;
    expect(await precheckStatement([await pdfWith([oneKeyword])])).toMatchObject({ ok: false, code: 'not_a_statement' });
  });

  it('sends scanned PDFs and photos to the gatekeeper without a keyword check', async () => {
    const scan = await precheckStatement([await blankPdf(3)]);
    expect(scan).toMatchObject({ ok: true, keywordCheck: 'skipped', pages: 3 });
    const photos = await precheckStatement([JPEG, PNG, HEIC]);
    expect(photos).toMatchObject({ ok: true, keywordCheck: 'skipped', pages: 3 });
    if (photos.ok) expect(photos.files.map((f) => f.kind)).toEqual(['jpeg', 'png', 'heic']);
  });

  it('rejects more than 12 pages, in one PDF or as photos', async () => {
    expect(await precheckStatement([await blankPdf(13)])).toMatchObject({ ok: false, code: 'too_many_pages' });
    expect(await precheckStatement(Array.from({ length: 13 }, () => JPEG))).toMatchObject({ ok: false, code: 'too_many_pages' });
    expect(await precheckStatement([await blankPdf(10), JPEG, JPEG, JPEG])).toMatchObject({ ok: false, code: 'too_many_pages' });
    expect(await precheckStatement([await blankPdf(12)])).toMatchObject({ ok: true, pages: 12 });
  });

  it('rejects uploads over 10 MB before opening them', async () => {
    const big = new Uint8Array(PRECHECK_LIMITS.maxBytes + 1);
    big.set(new TextEncoder().encode('%PDF-1.7'));
    expect(await precheckStatement([big])).toMatchObject({ ok: false, code: 'too_large', reason: PRECHECK_MESSAGES.too_large });
    const half = new Uint8Array(PRECHECK_LIMITS.maxBytes / 2 + 1);
    half.set(JPEG);
    expect(await precheckStatement([half, half])).toMatchObject({ ok: false, code: 'too_large' });
  });

  it('rejects other file types, even when one file in the upload is fine', async () => {
    const zip = new TextEncoder().encode('PK\u0003\u0004 not a statement');
    expect(await precheckStatement([zip])).toMatchObject({ ok: false, code: 'unsupported_type' });
    expect(await precheckStatement([JPEG, zip])).toMatchObject({ ok: false, code: 'unsupported_type' });
  });

  it('rejects a damaged PDF', async () => {
    const broken = new TextEncoder().encode('%PDF-1.7\nthis is not really a pdf');
    expect(await precheckStatement([broken])).toMatchObject({ ok: false, code: 'unreadable_pdf' });
  });

  it('rejects an empty upload', async () => {
    expect(await precheckStatement([])).toMatchObject({ ok: false, code: 'no_files', hash: null });
    expect(await precheckStatement([new Uint8Array()])).toMatchObject({ ok: false, code: 'no_files' });
  });

  it('gives the same file the same hash, and a different upload a different one', async () => {
    const pdf = await pdfWith([STATEMENT_TEXT]);
    const a = await precheckStatement([pdf]);
    const b = await precheckStatement([new Uint8Array(pdf)]);
    const c = await precheckStatement([await pdfWith([`${STATEMENT_TEXT}\nNovember`])]);
    expect(a.hash).toBe(b.hash);
    expect(a.hash).not.toBe(c.hash);
    // Photos: the order of pages is part of the upload.
    const ab = await precheckStatement([JPEG, PNG]);
    const ba = await precheckStatement([PNG, JPEG]);
    expect(ab.hash).not.toBe(ba.hash);
  });
});
