import type Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { EXTRACTION_INSTRUCTION, EXTRACTION_PROMPT } from './prompt';
import { StatementExtractionSchema, type StatementExtraction } from './schema';

/** The current Sonnet. Change it here only; the eval and the Edge Function both read it. */
export const READER_MODEL = 'claude-sonnet-5-5';

export type StatementMediaType = 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';

/** One uploaded file: a whole PDF, or one photo of a page. */
export interface StatementFile {
  mediaType: StatementMediaType;
  /** Base64 file bytes, no newlines. */
  base64: string;
}

function fileBlock(file: StatementFile): Anthropic.Beta.BetaContentBlockParam {
  if (file.mediaType === 'application/pdf') {
    return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: file.base64 } };
  }
  return { type: 'image', source: { type: 'base64', media_type: file.mediaType, data: file.base64 } };
}

/** The request body for one statement (files first, then the instruction). Pure, so it can be tested and reused. */
export function buildExtractionRequest(files: StatementFile[], model: string = READER_MODEL) {
  return {
    model,
    max_tokens: 64000,
    // Adaptive thinking at high effort: reading many fee lines is careful work.
    thinking: { type: 'adaptive' as const },
    output_config: { effort: 'high' as const, format: betaZodOutputFormat(StatementExtractionSchema) },
    // If Sonnet declines on a safety classifier, the API re-runs the same request on a fallback model inside the
    // same call. The statement still goes only to the Claude API (rule 7).
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default' as const,
    system: EXTRACTION_PROMPT,
    messages: [{ role: 'user' as const, content: [...files.map(fileBlock), { type: 'text' as const, text: EXTRACTION_INSTRUCTION }] }],
  };
}

export type ExtractionResult =
  | { ok: true; extraction: StatementExtraction; model: string; inputTokens: number; outputTokens: number }
  | { ok: false; error: 'refused' | 'truncated' | 'unparseable'; model: string };

/**
 * Read one statement with Claude. The caller supplies the client (credentials stay with the caller).
 * Never logs anything; errors carry a code, never statement text.
 */
export async function extractStatement(client: Anthropic, files: StatementFile[], model: string = READER_MODEL): Promise<ExtractionResult> {
  const message = await client.beta.messages.stream(buildExtractionRequest(files, model)).finalMessage();
  if (message.stop_reason === 'refusal') return { ok: false, error: 'refused', model: message.model };
  if (message.stop_reason === 'max_tokens') return { ok: false, error: 'truncated', model: message.model };
  const parsed = StatementExtractionSchema.safeParse(message.parsed_output);
  if (!parsed.success) return { ok: false, error: 'unparseable', model: message.model };
  return {
    ok: true,
    extraction: parsed.data,
    model: message.model,
    inputTokens: message.usage.input_tokens,
    outputTokens: message.usage.output_tokens,
  };
}
