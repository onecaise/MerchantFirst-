import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { sampleStatementFor, sampleStatementInfo } from '@/data/sample';
import { buildAnalysis, type Analysis } from './combined';

/**
 * The shared source for every screen that shows figures: the month documents and their combined statement
 * (see combined.ts). Reading sets the documents; Fee Check, All line items, the fee sheet, the questions and
 * Quotes read from here. Never read sample data on a screen directly.
 */
interface AnalysisState extends Analysis {
  setDocuments(ids: string[]): void;
}

const Ctx = createContext<AnalysisState | null>(null);

/** Preview id when nothing was uploaded: one sample month. */
const PREVIEW_DOCUMENT = 'sample';

export function AnalysisProvider({ children }: { children: ReactNode }) {
  const [documentIds, setDocumentIds] = useState<string[]>([]);
  const value = useMemo<AnalysisState>(() => {
    // TODO(supabase): load each document's statement once its status is `ready`.
    const months = (documentIds.length > 0 ? documentIds : [PREVIEW_DOCUMENT]).map(sampleStatementFor);
    return {
      ...buildAnalysis(documentIds, months, sampleStatementInfo.month),
      setDocuments: (ids) => setDocumentIds((prev) => (prev.join(',') === ids.join(',') ? prev : ids)),
    };
  }, [documentIds]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAnalysis(): AnalysisState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAnalysis must be used inside AnalysisProvider');
  return v;
}
