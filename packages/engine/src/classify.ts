import type { Bucket, FeeDictionaryEntry, LineItem } from './types';

export function normalizeFeeName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Fallback patterns for fees the dictionary hasn't seen yet. Dictionary wins when it matches. */
const FALLBACK_PATTERNS: Array<[RegExp, string, Bucket]> = [
  [/pci.*(non|fail)/, 'pci_non_compliance', 'junk'],
  [/statement fee/, 'statement_fee', 'junk'],
  [/annual fee/, 'annual_fee', 'junk'],
  [/(monthly )?minimum/, 'monthly_minimum', 'junk'],
  [/batch/, 'batch_fee', 'junk'],
  [/regulatory|compliance/, 'regulatory_fee', 'junk'],
  [/(account )?maintenance/, 'account_maintenance', 'junk'],
  [/\b(irs|tin)\b/, 'tin_fee', 'junk'],
  [/non.?qual/, 'nonqual_surcharge', 'junk'],
  [/interchange/, 'interchange', 'interchange'],
  [/assessment|nabu|fanf|acquirer processing fee|network access|kilobyte|dues/, 'brand_fee', 'card_brand'],
  [/discount|markup|per item|transaction fee|auth/, 'processor_fee', 'processor_markup'],
];

export function classifyFee(rawName: string, dictionary: FeeDictionaryEntry[]): { feeType: string; bucket: Bucket } {
  const name = normalizeFeeName(rawName);
  const exact = dictionary.find((d) => normalizeFeeName(d.alias) === name);
  if (exact) return { feeType: exact.feeType, bucket: exact.bucket };
  const partial = dictionary
    .filter((d) => name.includes(normalizeFeeName(d.alias)))
    .sort((a, b) => b.alias.length - a.alias.length)[0];
  if (partial) return { feeType: partial.feeType, bucket: partial.bucket };
  for (const [re, feeType, bucket] of FALLBACK_PATTERNS) {
    if (re.test(name)) return { feeType, bucket };
  }
  return { feeType: 'unknown', bucket: 'unknown' };
}

export function classifyLineItems(items: LineItem[], dictionary: FeeDictionaryEntry[]): LineItem[] {
  return items.map((item) => (item.bucket ? item : { ...item, ...classifyFee(item.rawName, dictionary) }));
}
