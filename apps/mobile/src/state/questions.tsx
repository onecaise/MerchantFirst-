import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { StatementData } from '@savings/engine';
import { sampleStatement } from '@/data/sample';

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

type Key = keyof Answers;

interface QuestionsState {
  answers: Answers;
  /** Answers that still hold the value read from the statement (cleared once the merchant changes them). */
  prefilled: ReadonlySet<Key>;
  set: <K extends Key>(key: K, value: Answers[K]) => void;
}

const Ctx = createContext<QuestionsState | null>(null);

/** Which typical-sale range an average ticket (cents) falls in. Labels only, not savings math. */
export function typicalSaleFor(averageCents: number): TypicalSale {
  if (averageCents < 2_500) return 'under_25';
  if (averageCents < 10_000) return '25_100';
  if (averageCents < 50_000) return '100_500';
  return 'over_500';
}

/** Answers we can read straight off the statement. Everything else stays unanswered. */
export function prefillFromStatement(s: StatementData): { answers: Answers; prefilled: Set<Key> } {
  const answers: Answers = { channels: [], equipment: [] };
  const prefilled = new Set<Key>();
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

export function QuestionsProvider({ children, statement = sampleStatement }: { children: ReactNode; statement?: StatementData }) {
  const [state, setState] = useState(() => prefillFromStatement(statement));
  const value = useMemo<QuestionsState>(
    () => ({
      answers: state.answers,
      prefilled: state.prefilled,
      set: (key, v) =>
        setState((prev) => {
          const prefilled = new Set(prev.prefilled);
          prefilled.delete(key);
          return { answers: { ...prev.answers, [key]: v }, prefilled };
        }),
    }),
    [state],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useQuestions(): QuestionsState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useQuestions must be used inside QuestionsProvider');
  return v;
}

/** The early termination fee to pass into compareQuotes, or 'unknown' when the merchant isn't sure. */
export function earlyTerminationInput(a: Answers): number | 'unknown' {
  if (a.earlyTermination === 'not_sure') return 'unknown';
  if (a.earlyTermination === 'yes') return a.earlyTerminationFeeCents ?? 0;
  return 0;
}
