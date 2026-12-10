# Partner term sheet (draft): rules the code must enforce

Full draft for leadership and legal: "Processing Partner Term Sheet (draft)", https://claude.ai/artifact/4Th9VaKvzurqRdpbUDyBW1. Not signed. Change this file if the signed terms differ.

| Rule | Where it lives in code |
| --- | --- |
| Partners see only the anonymous summary until the merchant taps Connect | `quote_requests.summary`, `partner_requests` view, `connections` (RLS) |
| Summary has no name, owner, address, phone, email or account numbers | Edge Function that builds the summary; test it |
| Quote or decline within 3 business days; requests close after | `quote_requests.expires_at`; `can_quote()` blocks late quotes |
| Quotes are firm for 30 days | Show "firm until" in the app; connect button disabled after |
| Standard quote format, all required fields | `quotes` columns; partner portal form validation |
| Any fee not in the quote can't be charged in the first 12 months | Merchant-facing copy on the quote detail screen |
| Ranking: 12-month net savings, ties by submission time, never padded | `packages/engine/src/quotes.ts` `compareQuotes` |
| Tap Swipe ranked the same way, labeled "Offered by Tap Swipe, which runs this app" | `is_affiliated` flag → UI label; no boost in engine |
| Tap Swipe sales can't see other partners' quotes | RLS: quotes readable only by their own partner, the merchant, admins |
| Coverage controls which requests a partner gets | `partner_coverage` |
| Any partner fee is disclosed and never affects ranking | Ranking explanation copy; fees are not an engine input |
