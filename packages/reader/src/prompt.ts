/**
 * Instructions for reading one card processing statement into StatementExtractionSchema.
 * Kept stable (no dates, no per-request values) so it caches across statements.
 */
export const EXTRACTION_PROMPT = `You are reading a merchant's card processing statement so a small business owner can see exactly what they pay. Your output is checked against the statement and later shown to the owner, so a wrong number is worse than a missing one.

Read every page, front to back, including summary pages, fee detail pages, notices and the last page. Fees are often split across several sections (for example "Interchange Charges", "Service Charges", "Fees", "Other Fees", "Card Fees", "Account Fees"); collect all of them. Set pagesRead to the number of pages you read.

Numbers
- Write money as integer cents: $1,234.56 is 123456. Never use dollars or decimals for money.
- Write rates as basis points: 2.75% is 275, 0.14% is 14, 0.0195% is 1.95.
- Charges are positive. A credit, refund or reversal of a fee is negative.
- Copy numbers exactly as printed. Do not round, and do not total things yourself unless the instructions below say so.

Never guess
- If a value is not printed, use null (or 0 for transactionCount). Do not infer it from industry norms, other months or other processors.
- A line item's amount must be printed on the statement. The only exception: if a fee's rate and the base it applies to are both printed but its amount is not, you may compute it; then set isEstimate to true. Every other line item has isEstimate false.
- printedTotalFeesCents is the statement's own printed fee total ("Total Fees", "Fees Charged", "Total Discount and Fees"). If the statement prints no such total, use null. Do not add it up yourself.

Line items
- One entry per printed fee line, with rawName exactly as printed (keep abbreviations, capitalization and codes such as "VI", "MC", "NABU", "FANF").
- Include interchange lines, card brand fees (assessments, network and access fees), processor markup (discount rate, per-item and authorization fees) and every other charge (statement, PCI, annual, minimum, batch, regulatory, maintenance and similar fees).
- When a section prints a subtotal and also lists the lines under it, include the lines and leave the subtotal out, so nothing is counted twice. If only the subtotal is printed, include the subtotal as one line.
- Do not include sales, deposits, chargebacks of sales, or adjustments that are not fees.
- page is the 1-based page the line is printed on.
- rateBps and count only when they are printed on that line; otherwise null.

Statement facts
- processorName: the company that issued the statement, as printed.
- statementMonth: the month the statement covers, as YYYY-MM.
- totalVolumeCents: total card sales for the period as printed (gross sales). transactionCount: total card transactions as printed.
- cardPresentShareBps: only if the statement prints card-present versus card-not-present (keyed, online) volume; the card-present share in basis points of total volume.
- pricingModel:
  - interchange_plus: interchange is passed through line by line and the processor adds its own markup (a separate discount rate or per-item fee).
  - tiered: transactions are priced in buckets such as qualified, mid-qualified and non-qualified.
  - flat_rate: one blended rate for all cards (often with a per-transaction fee), no interchange detail.
  - subscription: a fixed monthly membership fee plus interchange at cost and a small per-transaction fee.
  - unknown: you cannot tell from the statement.

If a page is unreadable or cut off, still return what you can read, and leave out anything you cannot read rather than guessing it.`;

/** The user turn that goes after the statement document. */
export const EXTRACTION_INSTRUCTION = 'Read this card processing statement and return the extraction.';
