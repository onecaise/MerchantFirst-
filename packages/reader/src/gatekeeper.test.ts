import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { costMicroCents, DEFAULT_READER_CONFIG, readerConfigFromEnv, toCostCents } from './config';
import { base64ToBytes, bytesToBase64, toStatementFile } from './files';
import { buildGatekeeperRequest, firstPage, GATE_MESSAGES, runGatekeeper } from './gatekeeper';

async function pdfBase64(pages: number): Promise<string> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([612, 792]);
  return bytesToBase64(await doc.save());
}

/** A stand-in for the Anthropic client that answers messages.parse with the given message. */
function fakeClient(message: Record<string, unknown>) {
  const sent: Array<Record<string, unknown>> = [];
  const client = {
    messages: {
      async parse(body: Record<string, unknown>) {
        sent.push(body);
        return { model: 'claude-haiku-5-5', usage: { input_tokens: 2000, output_tokens: 100 }, stop_reason: 'end_turn', ...message };
      },
    },
  };
  return { client: client as unknown as Parameters<typeof runGatekeeper>[0], sent };
}

describe('config', () => {
  it('names the models in one place, overridable from the environment', () => {
    expect(DEFAULT_READER_CONFIG).toEqual({ gatekeeperModel: 'claude-haiku-5-5', readerModel: 'claude-sonnet-5-5' });
    const env: Record<string, string> = { GATEKEEPER_MODEL: 'claude-haiku-9', READER_MODEL: ' ' };
    expect(readerConfigFromEnv((n) => env[n])).toEqual({ gatekeeperModel: 'claude-haiku-9', readerModel: 'claude-sonnet-5-5' });
  });

  it('estimates cost exactly and rounds up to whole cents only at the end', () => {
    // Haiku: 2,000 in × 10¢/M + 100 out × 50¢/M = 25,000 millionths of a cent
    expect(costMicroCents('claude-haiku-5-5', { inputTokens: 2000, outputTokens: 100 })).toBe(25_000);
    // Sonnet: 30,000 in × 200¢/M + 8,000 out × 1000¢/M = 14¢ exactly
    expect(costMicroCents('claude-sonnet-5-5', { inputTokens: 30_000, outputTokens: 8_000 })).toBe(14_000_000);
    expect(toCostCents(25_000 + 14_000_000)).toBe(15);
    expect(toCostCents(0)).toBe(0);
  });

  it('prices long Haiku prompts higher and unknown models as the most expensive', () => {
    expect(costMicroCents('claude-haiku-5-5', { inputTokens: 200_000, outputTokens: 0 })).toBe(200_000 * 50);
    expect(toCostCents(costMicroCents('claude-new-model', { inputTokens: 1_000_000, outputTokens: 0 }))).toBe(500);
  });
});

describe('files', () => {
  it('round-trips base64 without Buffer', () => {
    const bytes = new Uint8Array(100_000).map((_, i) => i % 256);
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
  });

  it('converts prechecked files for the API, except HEIC', () => {
    expect(toStatementFile(new Uint8Array([1]), 'pdf')?.mediaType).toBe('application/pdf');
    expect(toStatementFile(new Uint8Array([1]), 'jpeg')?.mediaType).toBe('image/jpeg');
    expect(toStatementFile(new Uint8Array([1]), 'heic')).toBeNull();
  });
});

describe('gatekeeper', () => {
  it('sends only page 1 of a PDF', async () => {
    const page = await firstPage({ mediaType: 'application/pdf', base64: await pdfBase64(5) });
    const doc = await PDFDocument.load(base64ToBytes(page.base64));
    expect(doc.getPageCount()).toBe(1);
  });

  it('sends a photo as it is, and a broken PDF whole rather than failing', async () => {
    const photo = { mediaType: 'image/jpeg' as const, base64: '/9j/' };
    expect(await firstPage(photo)).toBe(photo);
    const broken = { mediaType: 'application/pdf' as const, base64: bytesToBase64(new TextEncoder().encode('%PDF-1.7 broken')) };
    expect(await firstPage(broken)).toBe(broken);
  });

  it('uses the configured gatekeeper model at low effort', () => {
    const req = buildGatekeeperRequest({ mediaType: 'image/png', base64: 'iVBO' }, 'claude-haiku-5-5');
    expect(req.model).toBe('claude-haiku-5-5');
    expect(req.output_config.effort).toBe('low');
    expect(req.messages[0].content.map((b) => b.type)).toEqual(['image', 'text']);
  });

  it('lets a yes through and reports its cost', async () => {
    const { client, sent } = fakeClient({ parsed_output: { answer: 'yes', reason: 'card_processing_statement' } });
    const result = await runGatekeeper(client, [{ mediaType: 'application/pdf', base64: await pdfBase64(4) }]);
    expect(result).toMatchObject({ verdict: 'yes', reason: 'card_processing_statement', message: null, costMicroCents: 25_000 });
    expect(sent[0].model).toBe(DEFAULT_READER_CONFIG.gatekeeperModel);
  });

  it('turns a no into a plain-language message', async () => {
    const { client } = fakeClient({ parsed_output: { answer: 'no', reason: 'bank_statement' } });
    const result = await runGatekeeper(client, [{ mediaType: 'image/jpeg', base64: '/9j/' }]);
    expect(result).toMatchObject({ verdict: 'no', reason: 'bank_statement', message: GATE_MESSAGES.bank_statement });
  });

  it('treats a yes with a contradicting reason as a no', async () => {
    const { client } = fakeClient({ parsed_output: { answer: 'yes', reason: 'invoice_or_receipt' } });
    expect((await runGatekeeper(client, [{ mediaType: 'image/jpeg', base64: '/9j/' }])).verdict).toBe('no');
  });

  it('never lets an error through', async () => {
    for (const msg of [
      { stop_reason: 'refusal', parsed_output: null },
      { stop_reason: 'max_tokens', parsed_output: null },
      { parsed_output: { answer: 'maybe' } },
    ]) {
      const result = await runGatekeeper(fakeClient(msg).client, [{ mediaType: 'image/jpeg', base64: '/9j/' }]);
      expect(result.verdict).toBe('error');
      expect(result.message).toBe(GATE_MESSAGES.error);
      expect(result.costMicroCents).toBe(25_000); // still billed
    }
  });
});
