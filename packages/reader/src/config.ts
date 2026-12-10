/**
 * Models and prices for statement reading. Change models here (or with the READER_MODEL / GATEKEEPER_MODEL
 * environment variables); nothing else names a model.
 */

export interface ReaderConfig {
  /** Cheap yes/no check on page 1: is this a card processing statement? */
  gatekeeperModel: string;
  /** The full read of every page. */
  readerModel: string;
}

export const DEFAULT_READER_CONFIG: ReaderConfig = {
  gatekeeperModel: 'claude-haiku-5-5',
  readerModel: 'claude-sonnet-5-5',
};

/** Config with optional overrides from the environment. Pass `(name) => process.env[name]` or `Deno.env.get`. */
export function readerConfigFromEnv(env: (name: string) => string | undefined): ReaderConfig {
  return {
    gatekeeperModel: env('GATEKEEPER_MODEL')?.trim() || DEFAULT_READER_CONFIG.gatekeeperModel,
    readerModel: env('READER_MODEL')?.trim() || DEFAULT_READER_CONFIG.readerModel,
  };
}

/** List prices in cents per million tokens. Integers, per rule 1. */
export interface ModelPrice {
  inputCentsPerMTok: number;
  outputCentsPerMTok: number;
  /** Some models charge more once a prompt passes a size. */
  longPrompt?: { overInputTokens: number; inputCentsPerMTok: number; outputCentsPerMTok: number };
}

export const MODEL_PRICES: Record<string, ModelPrice> = {
  'claude-haiku-5-5': {
    inputCentsPerMTok: 10,
    outputCentsPerMTok: 50,
    longPrompt: { overInputTokens: 100_000, inputCentsPerMTok: 50, outputCentsPerMTok: 250 },
  },
  'claude-sonnet-5-5': { inputCentsPerMTok: 200, outputCentsPerMTok: 1000 },
  'claude-sonnet-5': { inputCentsPerMTok: 200, outputCentsPerMTok: 1000 },
  'claude-opus-5-5': { inputCentsPerMTok: 400, outputCentsPerMTok: 2000 },
  'claude-opus-4-8': { inputCentsPerMTok: 500, outputCentsPerMTok: 2500 },
};

/** A model missing from the table (a new default, or a refusal fallback) is priced as the most expensive one. */
const UNKNOWN_MODEL_PRICE: ModelPrice = Object.values(MODEL_PRICES).reduce((max, p) =>
  p.outputCentsPerMTok > max.outputCentsPerMTok ? p : max,
);

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

/**
 * Cost of one call in millionths of a cent (an exact integer). Add these up across calls and convert with
 * `toCostCents` once, at the end (rule 1: round only at the final step).
 */
export function costMicroCents(model: string, usage: TokenUsage): number {
  const price = MODEL_PRICES[model] ?? UNKNOWN_MODEL_PRICE;
  const tier = price.longPrompt && usage.inputTokens > price.longPrompt.overInputTokens ? price.longPrompt : price;
  return usage.inputTokens * tier.inputCentsPerMTok + usage.outputTokens * tier.outputCentsPerMTok;
}

/** Whole cents, rounded up, so the daily budget errs on the side of stopping early. */
export function toCostCents(microCents: number): number {
  return Math.ceil(microCents / 1_000_000);
}
