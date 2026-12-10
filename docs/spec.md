# Business Savings App — Product Spec v2

Source of truth: the "Business Savings App — Product Spec v2" doc (https://claude.ai/artifact/MPQtFcNBSL3XGDurfKQL5P). This file mirrors it for Claude Code. Owen's original v1 spec is in `docs/archive/spec-v1.md` for history only.

## Overview

The app reads a business's card processing statement and, for free, shows exactly what it pays and lets it compare real processing quotes from Tap Swipe and other processors. Tap Swipe earns when merchants switch their processing to it. Merchants pay only for two things: POS system quoting (one-time fee) and monthly fee monitoring (priced by card volume).

| | |
| --- | --- |
| Who it's for | Any US business that accepts cards. Biggest savings: about $20k–$400k/month on older tiered or bundled pricing. |
| Platforms | Established Business (has a statement) and New Business (has a processor's quote or contract). |
| Launch device | iPhone first, then Android and web from the same Expo codebase. |
| Revenue | New Tap Swipe processing clients (main source), POS Quote purchases, Monitor subscriptions. |
| Partners | Leadership is securing agreements with other processors to supply processing quotes. |
| Trust | Tap Swipe competes in the quotes under the same published ranking rules and is labeled on screen. |

## Products and pricing

| Product | Price | What the merchant gets | How it earns |
| --- | --- | --- | --- |
| Fee Check | Free | Effective rate, total fees, four fee buckets, every fee named and explained, junk fees to drop, renegotiation call script, PDF report | Brings merchants in; leads to quotes |
| Processing Quotes | Free | Real quotes from Tap Swipe and partners, ranked by 12-month net savings, one tap to connect | Tap Swipe processing revenue; partner fees only where agreed |
| POS Quote | $49 one time (test $29–$79) | Guided questions, then 5 hardware options that work with the merchant's POS system, with quotes and 3-year total cost including processing | Merchant |
| Monitor | $19 / $49 / $99 a month by card volume (<$25k, $25k–$100k, >$100k); yearly = 2 months free | Monthly statement checks, alerts, monthly fee report, fresh quotes yearly. Free for 12 months for merchants who switch to Tap Swipe. | Merchant, or Tap Swipe's processing margin |

New Business: Fee Check runs on a quote or contract ("Quote Check"). Processing Quotes use expected volume. POS Quote covers first-time setup. Monitor starts with the first real statement.

## Merchant flow

Free path:
1. Sign up, choose Established or New Business. No payment.
2. Add the statement: camera scan, PDF, or forwarded email (new businesses: quote or contract).
3. The app reads it (~1 minute). Low-confidence reads go to human review first.
4. Fee Check: effective rate, total fees, fee ring, every fee explained, junk fees to drop.
5. Business questions: 7 screens, prefilled from the statement.
6. Request processing quotes: one tap after a consent screen. Quotes arrive within 3 business days.
7. Decide: switch with one tap, or stay and use the call script.

Paid add-ons:
- POS Quote ($49 once): offered to new businesses, or when equipment answers show old or limited gear. Also on the home screen.
- Monitor: offered at the end of either path. Free 12 months after switching to Tap Swipe.

## POS Quote (paid, one time)

Recommends 5 hardware options that work with the merchant's POS system (or the one they plan to use), with 3-year total cost including processing.

Flow: choose goal (first setup / upgrade) → pay once (IAP) → ~10 questions, starting with the POS system → 5 hardware options ranked by fit and 3-year cost → request quote/demo or connect with an installer.

| Factor | Asked | Used for |
| --- | --- | --- |
| Price | Upfront and monthly budget; buy vs lease vs free with processing | Filters; 3-year total cost |
| Business model | Industry; counter/table/mobile/online/appointment; locations and registers | Hardware types that fit |
| Integrations | Accounting, online store, payroll, scheduling, ordering, inventory | Keeps only compatible hardware |
| Must-have features | Inventory, tipping, tableside, kitchen display, loyalty, gift cards, staff, offline | Feature match score |
| Local support | On-site install, local rep, fast repair | Ranks nearby support higher |
| Processing lock-in | Willingness to switch; contract length | Flags hardware tied to one processor |
| Existing equipment (Established) | Terminals, printers, scanners, drawers | Credits reusable gear |

Each hardware card: name and what's included (terminal, register, printer, scanner, cash drawer), upfront cost, monthly software cost, required processor and its cost (from the statement), 3-year total, local support, top reasons it fits.

Rules: total cost always includes processing; Tap Swipe hardware is labeled and ranked by the same math; show what moves over and any early termination fee; prices are estimates unless vendor-confirmed; catalog, feature matrix and installers by ZIP are editable in admin.

## Statement analysis engine

Buckets: interchange (not negotiable), card brand fees (not negotiable), processor markup (negotiable), junk fees (often removable).

Junk fees (starting list): PCI non-compliance, statement, annual, monthly minimum, batch, "regulatory"/"compliance", account maintenance, IRS/TIN, network/access fees above the real brand fee, non-qualified surcharges.

Pricing models: interchange-plus, tiered, flat rate, subscription. On tiered/flat statements interchange is estimated, labeled "estimated", and shown as a range.

Rules: confidence score on every statement (low → human review, merchant sees "We're double-checking"); ranges, not false precision; up to 3 statements; one tested engine for Fee Check, quote comparison, POS Quote processing costs and Monitor.

Data: interchange tables (owner updates them), fee dictionary, test set of real statements.

## Business questions

| # | Question | Answers | Controls |
| --- | --- | --- | --- |
| 1 | What kind of business is it? | 6 categories | Interchange; partner fit |
| 2 | How do customers pay? | In person, online, phone, invoice (multi) | Card-present vs not; partner fit |
| 3 | What's a typical sale? | 4 ranges | Pricing fit |
| 4 | Monthly card sales? | Number, prefilled | Savings math; Monitor price level |
| 5 | What do you use to take payments? | POS, terminal, online checkout, phone reader (multi) | Partners that need no new hardware |
| 6 | What matters most? | Lowest cost, next-day funding, better POS, pass fees on | Tie-breaks; quote request |
| 7 | Early termination fee? | Yes (amount), no, not sure | Switching cost; "not sure" shows both |

## Processing quotes

1. Merchant taps Request quotes and approves what is shared.
2. Anonymous summary goes to every partner whose coverage matches (industry, volume, payment types, equipment). No name, owner, address or account numbers.
3. Partners reply in the partner portal within 3 business days, in the standard format.
4. The engine ranks each quote against the merchant's statement.
5. The merchant connects with one partner; only then does that partner get contact details.

Standard quote format: pricing model and rates, per-transaction fees, monthly fees, equipment and cost, setup fees, contract length, early termination fee, funding speed, rate-guarantee period.

Ranking: 12-month net savings (yearly savings minus switching costs incl. current ETF). Published method. Tap Swipe ranked by the same math and labeled. Never pad the list; if nothing beats current pricing, say so and show the call script.

Partner agreement must cover: 3-day response time; firm pricing; any lead fee or referral share and switch tracking; data use limits; equal rules for Tap Swipe; coverage.

## Monitor

Statements arrive by monthly upload reminder or email forwarding (PDF attachments). No portal logins.

Alerts: new fees; markup or per-transaction increases; effective rate above normal range; removed junk fee returns; contract 60 days from renewal/end; terminal near end of support or failing security standards.

Monthly report: volume, total fees, effective rate, change vs last month and 12-month trend, money saved since joining, alerts, full fee breakdown. Yearly fresh quotes.

| Card volume | Monthly | Yearly | Covered by a 0.3% saving from about |
| --- | --- | --- | --- |
| Under $25,000 | $19 | $190 | $6,500/month |
| $25,000–$100,000 | $49 | $490 | $16,000/month |
| Over $100,000 | $99 | $990 | $33,000/month |

## Technical build

| Part | Built with | Does |
| --- | --- | --- |
| Merchant app | Expo (React Native), TypeScript; iOS first | Upload, Fee Check, questions, quotes, POS Quote, Monitor |
| Backend | Supabase (Postgres + RLS, Auth, Storage, Edge Functions) | Data, files, jobs, notifications |
| Reader + engine | Claude API + tested TS engine (`packages/engine`) | Line items, buckets, junk fees, confidence, ranges; quote comparison |
| Partner portal | Next.js, part of the admin app | Anonymous requests, quote submission, leads |
| Admin | Next.js | Fee dictionary, interchange, review queue, coverage, catalog |

Payments: POS Quote = one-time IAP; Monitor = 3 subscription levels (monthly + yearly); RevenueCat; App Store via Lance; US web checkout later.

Security: encrypt at rest and in transit; merchant deletion; no contact details before connect; partner data walled off from Tap Swipe sales; SOC 2 later.

## Compliance and trust

Ownership disclosure on results; published ranking method; "estimated" on every figure, no "guaranteed"; consent before quote requests; surcharge rules by state (some states ban credit surcharges; no debit surcharges); privacy policy and retention; IAP for paid products; demo account for App Review.

## Build phases

| Phase | Builds | Gate |
| --- | --- | --- |
| 0. Validate | 50–100 real statements through the reader; partner agreements; legal review | Accuracy acceptable; ≥3 partners signed |
| 1. Fee Check + Processing Quotes (free) | Upload, reading, Fee Check, questions, Quote Check, quote requests, consent, partner portal, ranking, connect; TestFlight ~20 merchants | Scans complete; quotes within 3 days; some switch to Tap Swipe |
| 2. Monitor | Reminders, forwarding, alerts, report, 3 subscription levels | Subscribers keep paying past month 3 |
| 3. POS Quote | Questions, hardware catalog, scoring, IAP, installer connections | Merchants buy it and request quotes |
| 4. Later | Android, web | After Phase 3 |
