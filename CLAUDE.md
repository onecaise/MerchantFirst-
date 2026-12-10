# Business Savings App — instructions for Claude Code

The app reads a merchant's card processing statement (or a processor quote for new businesses) and, for free, shows exactly what they pay and ranks real processing quotes from Tap Swipe and partner processors. Paid products: POS Quote (one time) and Monitor (monthly, by card volume). Full product spec (v2): `docs/spec.md`. Build order and open decisions: `docs/build-plan.md`. Read both before starting a new phase.

## Stack
- **Mobile:** Expo (React Native) + TypeScript + Expo Router, in `apps/mobile`. iOS first, then Android, then web from the same codebase.
- **Admin panel + partner portal:** one Next.js + TypeScript app in `apps/admin`. Admin: fee dictionary, interchange tables, review queue, partner coverage, POS catalog. Partner portal: anonymous quote requests, quote submission in the standard format, leads.
- **Backend:** Supabase — Postgres with RLS, Auth, private Storage bucket `statements`, Edge Functions (Deno) in `supabase/functions`.
- **Purchases:** RevenueCat (App Store + Google Play). Its webhook is the ONLY thing that records purchases (`pos_quote_purchases`) and subscriptions (`monitor_subscriptions`). Product IDs: `pos_quote` (one time), `monitor_s_monthly`, `monitor_s_yearly`, `monitor_m_monthly`, `monitor_m_yearly`, `monitor_l_monthly`, `monitor_l_yearly`. Keep them identical in App Store Connect, RevenueCat and code.
- **Statement reading:** Claude API (PDF/image input → JSON matching `LineItem[]`), run from a queued Edge Function job, never from the app.
- **App Store (iOS):** Lance (lance.app), connected to Claude Code as an MCP server: `npx add-mcp https://api.lance.app/mcp`. Lance builds, signs and uploads on its cloud Mac, handles TestFlight, review submissions and rejection fixes, creates the in-app purchase and subscription products, and manages the listing (screenshots, icon, metadata). Use Lance for anything in App Store Connect; don't hand-roll Xcode/fastlane steps. **Not yet:** the Apple Developer account isn't approved, so there are no TestFlight builds; test in Expo Go until it is.
- **In-app purchases at runtime:** Lance creates the subscription products in App Store Connect; the app still needs purchase code. Use RevenueCat (react-native-purchases) with product IDs matching what Lance created.
- **Google Play (later):** Lance covers Apple only. Use EAS Build + EAS Submit for Android when that phase starts.

## Layout
```
apps/mobile        Expo app (Expo Router, routes in src/app). Sample data in src/data until Supabase is wired.
apps/admin         Next.js admin (scaffold with: npx create-next-app@latest apps/admin --ts --app)
packages/engine    Pure TS: fee classification, breakdown, quote comparison, ranges, multi-statement. No I/O. Fully unit-tested.
packages/reader    Statement reader: precheck, gatekeeper, extraction, confidence, read limits (docs/reader.md). Eval: npm run reader:eval
supabase/          migrations/, functions/, seed.sql
docs/              spec.md, build-plan.md, partner-term-sheet.md, design-system.md, design-tokens.json (archive/ = v1, history only)
```

## Commands
- `npm test` — all workspace tests (engine: `cd packages/engine && npx vitest run`)
- `npm run typecheck`
- `npm run tokens` — regenerate theme tokens after editing docs/design-tokens.json
- In this cloud workspace api.expo.dev is blocked: use `EXPO_OFFLINE=1 npx expo install <pkg>`
- `supabase start` / `supabase db reset` — local DB with migrations + seed
- `supabase gen types typescript --local > packages/engine/src/db.types.ts` after every migration

## Rules (non-negotiable)
1. **Money is integer cents; rates are basis points.** Never use floats for stored money. Round only at the final step.
2. **All savings math lives in `packages/engine`** and is unit-tested. Apps and Edge Functions call it; they never re-implement it.
3. **Every figure must trace back** to the statement and a submitted partner quote. Push each assumption into `assumptions[]`. Anything that depends on estimated interchange is shown as a range.
4. **Never pad the quote list.** If no quote beats current pricing, say so and show the renegotiation script.
5. **Tap Swipe is ranked by the same math** as every partner — no boosts, no tie-breaks in its favor — and flagged `is_affiliated` so the UI discloses it. Tap Swipe's sales team never sees other partners' quotes or merchant statements.
5a. **Partners see only the anonymous summary** (`quote_requests.summary`) until the merchant taps Connect. Never put a business name, owner, address or account number in the summary.
6. **No "guaranteed savings" language** anywhere in UI copy.
7. **Merchant data is sensitive** (merchant IDs, bank deposit details). Never log statement contents or line items. Never send them anywhere except the extraction call. Merchants can delete their uploads, and deletion removes Storage files too.
8. **RLS on every table.** New tables ship with policies in the same migration. Partner quotes are visible to the merchant who requested them and to the partner who wrote them, never to other partners; merchants see partner names through `partners_public`.
9. **Low-confidence extractions** (`confidence < 0.85`, tune later) go to `needs_review` and are not shown to the merchant until an admin approves them.
10. Schema changes = new migration file. Never edit an applied migration.

## Design (a clean UI is mandatory)
- Start every screen from `DESIGN.md` and the approved canvas. Read `DESIGN.md` first: rules from the owner's design reviews. Add to it (via `learn-taste`) whenever the owner corrects a design.
- Source of truth: `docs/design-system.md` (brand book) and `docs/design-tokens.json` (colors in light + dark, type, spacing, radius). Approved screen mockups: the "Business Savings — Basic tier screens" design canvas. Build screens to match them.
- Tokens are generated into `apps/mobile/src/theme/tokens.ts` by `npm run tokens` (never edit that file). Components use `useColors()`, `type`, `space` and `radius` from `@/theme` only: no raw hex, no ad-hoc pixel values. Shared building blocks live in `apps/mobile/src/components`; reuse them before making new ones.
- Skills in `.claude/skills/` (all from emilkowalski/skills, MIT). Which to use where:
  - **Mobile app (Expo):** `apple-design` (principles), `animate-expo` (build motion, gestures, sheets, haptics; start from its RECIPES.md), `emil-design-eng` (polish review of a component), `break-ui` (stress-test a screen with worst-case data before calling it done), `review-animations`, `improve-animations`, `find-animation-opportunities`, `remove-animations`, `choreograph`, `gestures`, `animation-vocabulary`, `animation-performance`, `prototype` (try several versions of one piece).
  - **Admin panel (Next.js web):** `animate`, `mobile-native`, `fix-layout-shift`, `pick-ui-library`, `ask-sonner` (toasts), plus `emil-design-eng` and `break-ui`.
  - **Any time:** `learn-taste`. When the owner corrects a design, record the rule in `DESIGN.md` so it isn't repeated. `ask-emil` for design questions.
  - `write-swift` is only for native Swift code (for example an iOS widget or extension). The main app is not Swift.
- Build with native iOS components (see "iOS patterns" in `docs/design-system.md`): Expo Router native stack with `headerLargeTitleEnabled`, `formSheet` sheets, `NativeTabs`, inset grouped lists, checkmark rows, menus and the native segmented control, SF Symbols (`expo-symbols`). Never build custom look-alikes of system controls.
- Font is the system font (SF Pro on iOS). Respect Dynamic Type: never fix the height of a container that holds text.
- One primary (brand) button per screen. Junk fees are `warning` orange, never red. Tap targets are at least 44×44.
- Press feedback on touch-down (scale 0.97). Springs: default `{ duration: 400, dampingRatio: 1 }`; sheets `{ duration: 300, dampingRatio: 0.8, velocity }`. Tab switches never animate. Every animation can be interrupted. Reduce Motion swaps motion for cross-fades.
- Every screen has designed empty, loading and error states.

## Conventions
- TypeScript strict everywhere. Prefer small pure functions.
- Tests next to code (`*.test.ts`). Statement extraction gets a fixture set in `packages/engine/fixtures/` (redacted real statements + expected JSON) used to measure accuracy.
- UI copy is plain-language: name each junk fee and explain it in one sentence (explanations live in `fee_dictionary`).
