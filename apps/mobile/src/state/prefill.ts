import type { StatementData } from '@savings/engine';

/** Business question answers and the ones read off the statement. Pure, so it's unit-tested. */

export type Industry = 'restaurant' | 'retail' | 'services' | 'health_beauty' | 'online_subscription' | 'other';
export type Channel = 'in_person' | 'online' | 'phone' | 'invoice';
export type TypicalSale = 'under_25' | '25_100' | '100_500' | 'over_500';
export type Equipment = 'pos' | 'terminal' | 'online_checkout' | 'phone_reader';
export type Priority = 'lowest_cost' | 'next_day_funding' | 'better_pos' | 'pass_fees';
export type EarlyTermination = 'yes' | 'no' | 'not_sure';

export interface Answers {
  industry?: Industry;
  channels: Channel[];
  typicalSale?: TypicalSale;
  /** Integer cents. */
  monthlyVolumeCents?: number;
  equipment: Equipment[];
  priority?: Priority;
  earlyTermination?: EarlyTermination;
  /** Integer cents. Only meaningful when earlyTermination is 'yes'. */
  earlyTerminationFeeCents?: number;
}

export type AnswerKey = keyof Answers;

export interface Prefill {
  answers: Answers;
  /** Answers that still hold the value read from the statement (cleared once the merchant changes them). */
  prefilled: Set<AnswerKey>;
}

/** Which typical-sale range an average ticket (cents) falls in. Labels only, not savings math. */
export function typicalSaleFor(averageCents: number): TypicalSale {
  if (averageCents < 2_500) return 'under_25';
  if (averageCents < 10_000) return '25_100';
  if (averageCents < 50_000) return '100_500';
  return 'over_500';
}

/** Answers we can read straight off the (combined) statement. Everything else stays unanswered. */
export function prefillFromStatement(s: StatementData): Prefill {
  const answers: Answers = { channels: [], equipment: [] };
  const prefilled = new Set<AnswerKey>();
  if (s.totalVolumeCents > 0) {
    answers.monthlyVolumeCents = s.totalVolumeCents;
    prefilled.add('monthlyVolumeCents');
  }
  if (s.transactionCount > 0 && s.totalVolumeCents > 0) {
    answers.typicalSale = typicalSaleFor(Math.round(s.totalVolumeCents / s.transactionCount));
    prefilled.add('typicalSale');
  }
  if (s.cardPresentShare != null) {
    const ch: Channel[] = [];
    if (s.cardPresentShare > 0) ch.push('in_person');
    if (s.cardPresentShare < 1) ch.push('online');
    answers.channels = ch;
    prefilled.add('channels');
  }
  return { answers, prefilled };
}

const EMPTY: Answers = { channels: [], equipment: [] };

/**
 * The statement changed (new months were read): refill every answer that still holds a statement value or
 * was never answered. Answers the merchant changed themselves are kept.
 */
export function refreshPrefill(prev: Prefill, s: StatementData): Prefill {
  const fresh = prefillFromStatement(s);
  const answers: Answers = { ...prev.answers };
  const prefilled = new Set<AnswerKey>();
  const keys = new Set<AnswerKey>([...prev.prefilled, ...fresh.prefilled]);
  for (const key of keys) {
    const untouched = prev.prefilled.has(key) || isUnanswered(prev.answers, key);
    if (!untouched) continue;
    if (fresh.prefilled.has(key)) {
      (answers as Record<AnswerKey, unknown>)[key] = fresh.answers[key];
      prefilled.add(key);
    } else {
      (answers as Record<AnswerKey, unknown>)[key] = EMPTY[key];
    }
  }
  return { answers, prefilled };
}

function isUnanswered(a: Answers, key: AnswerKey): boolean {
  const v = a[key];
  return v == null || (Array.isArray(v) && v.length === 0);
}
