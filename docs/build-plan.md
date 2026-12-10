# Build plan (v2)

Follows `docs/spec.md` (Product Spec v2). The v1 plan is in `docs/archive/build-plan-v1.md`.

## Decisions
| Area | Decision |
|---|---|
| Model | Free Fee Check + free processing quotes (Tap Swipe and partners). Paid: POS Quote ($49 one time) and Monitor ($19/$49/$99 a month by volume). |
| Mobile | Expo (React Native) + TypeScript + Expo Router; iOS → Android → web |
| Backend | Supabase (Postgres + RLS, Auth, Storage, Edge Functions). Hosted project created 2026-12-11; until then, local Supabase via the CLI. |
| Purchases | RevenueCat. Products: `pos_quote` (non-consumable, one time), `monitor_s_monthly/yearly`, `monitor_m_monthly/yearly`, `monitor_l_monthly/yearly` |
| App Store (iOS) | Lance via MCP in Claude Code, once the Apple Developer account is approved. Until then, test in Expo Go. |
| Google Play (later) | EAS Build / Submit |
| Statement reader | Claude API, queued job, confidence score + human review |
| Admin + partner portal | One Next.js app on the same Supabase project |
| Design | Design system + approved screens (design canvas); skills in `.claude/skills/`; owner's rules in `DESIGN.md` |
| Partners | Leadership signs processor agreements (term sheet: `docs/partner-term-sheet.md`) |

## Phases
0. **Validate:** 50–100 real statements through the reader; partner agreements; legal review. Gate: acceptable accuracy, ≥3 partners signed.
1. **Fee Check + Processing Quotes (free):** auth, platform choice, upload (camera, PDF, email), reader job, Fee Check, 7 questions, Quote Check, consent, quote requests, partner portal, ranking, connect. TestFlight with ~20 merchants.
2. **Monitor:** reminders, email forwarding, alerts, monthly report, 3 subscription levels.
3. **POS Quote:** POS questions, hardware catalog, scoring, one-time purchase, installer connections.
4. **Later:** Android, web.

## Done so far
- Engine: fee classification, breakdown, savings ranking, quote comparison with ranges, multi-statement averaging (tested).
- Database: initial schema + v2 migration (quotes, partners' coverage, POS catalog, purchases, subscriptions).
- Expo app scaffold with theme from the design tokens and the first screens on sample data.
- Design system, approved Basic screens, app icon concepts.

## Open items
- Hosted Supabase project (tomorrow), then apply migrations and wire auth.
- Apple Developer enrollment (company, needs D-U-N-S). Not approved yet: testing is in Expo Go, no TestFlight builds until it is.
- Test statements for Phase 0.
- Final app name and icon.
