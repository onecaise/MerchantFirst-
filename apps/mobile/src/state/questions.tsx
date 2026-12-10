import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useAnalysis } from './analysis';
import { prefillFromStatement, refreshPrefill, type AnswerKey, type Answers, type Prefill } from './prefill';

export * from './prefill';

interface QuestionsState {
  answers: Answers;
  /** Answers that still hold the value read from the statement (cleared once the merchant changes them). */
  prefilled: ReadonlySet<AnswerKey>;
  set: <K extends AnswerKey>(key: K, value: Answers[K]) => void;
}

const Ctx = createContext<QuestionsState | null>(null);

/**
 * Business question answers, prefilled from the shared combined statement (useAnalysis). When new months are
 * read, prefilled answers follow the new statement; answers the merchant changed are kept.
 * Must sit inside AnalysisProvider.
 */
export function QuestionsProvider({ children }: { children: ReactNode }) {
  const { combined } = useAnalysis();
  const [state, setState] = useState<Prefill & { from: typeof combined }>(() => ({ ...prefillFromStatement(combined), from: combined }));
  if (state.from !== combined) setState((prev) => ({ ...refreshPrefill(prev, combined), from: combined }));
  const value = useMemo<QuestionsState>(
    () => ({
      answers: state.answers,
      prefilled: state.prefilled,
      set: (key, v) =>
        setState((prev) => {
          const prefilled = new Set(prev.prefilled);
          prefilled.delete(key);
          return { ...prev, answers: { ...prev.answers, [key]: v }, prefilled };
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
