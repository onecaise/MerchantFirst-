import { describe, expect, it } from 'vitest';
import { checkUpload, PRECHECK_LIMITS, PRECHECK_MESSAGES, type UploadFacts } from './rules';
import * as precheck from './precheck';

const MB = 1024 * 1024;
const photo = (bytes = MB): UploadFacts => ({ kind: 'jpeg', bytes, pages: 1 });
const pdf = (pages: number | null, bytes: number | null = MB): UploadFacts => ({ kind: 'pdf', bytes, pages });

describe('checkUpload (the app-side precheck)', () => {
  it('uses the same limits and messages as the server precheck', () => {
    expect(precheck.PRECHECK_LIMITS).toBe(PRECHECK_LIMITS);
    expect(precheck.PRECHECK_MESSAGES).toBe(PRECHECK_MESSAGES);
  });

  it('passes a normal upload', () => {
    expect(checkUpload([pdf(4)])).toEqual({ ok: true });
    expect(checkUpload(Array.from({ length: 12 }, () => photo(500_000)))).toEqual({ ok: true });
    expect(checkUpload([pdf(4), pdf(4), pdf(4)])).toEqual({ ok: true });
  });

  it('asks for a file when nothing is added', () => {
    expect(checkUpload([])).toEqual({ ok: false, code: 'no_files', reason: PRECHECK_MESSAGES.no_files });
    expect(checkUpload([pdf(1, 0)])).toMatchObject({ code: 'no_files' });
  });

  it('applies 10 MB to the whole upload, not each file', () => {
    expect(checkUpload([pdf(2, PRECHECK_LIMITS.maxBytes)])).toEqual({ ok: true });
    expect(checkUpload([pdf(2, PRECHECK_LIMITS.maxBytes + 1)])).toMatchObject({ code: 'too_large', reason: PRECHECK_MESSAGES.too_large });
    expect(checkUpload([pdf(2, 6 * MB), pdf(2, 5 * MB)])).toMatchObject({ code: 'too_large' });
  });

  it('turns away types the reader can’t take', () => {
    expect(checkUpload([photo(), { kind: null, bytes: MB, pages: null }])).toMatchObject({ code: 'unsupported_type' });
  });

  it('counts pages across PDFs and photos, up to 12', () => {
    expect(checkUpload([pdf(12)])).toEqual({ ok: true });
    expect(checkUpload([pdf(13)])).toMatchObject({ code: 'too_many_pages', reason: PRECHECK_MESSAGES.too_many_pages });
    expect(checkUpload([pdf(10), photo(), photo(), photo()])).toMatchObject({ code: 'too_many_pages' });
    expect(checkUpload(Array.from({ length: 13 }, () => photo(100_000)))).toMatchObject({ code: 'too_many_pages' });
  });

  it('skips what it couldn’t learn instead of guessing: the server checks it', () => {
    expect(checkUpload([pdf(null, null)])).toEqual({ ok: true });
    expect(checkUpload([pdf(null), pdf(null), pdf(null)])).toEqual({ ok: true });
  });

  it('checks in the server’s order: size before type before pages', () => {
    const big = { kind: null, bytes: 11 * MB, pages: 40 };
    expect(checkUpload([big])).toMatchObject({ code: 'too_large' });
    expect(checkUpload([{ ...big, bytes: MB }])).toMatchObject({ code: 'unsupported_type' });
  });
});
