# Build plan

## Decisions made
| Area | Decision |
|---|---|
| Mobile | Expo (React Native) + TypeScript; iOS → Android → web |
| Backend | Supabase (Postgres + RLS, Auth, Storage, Edge Functions) |
| Subscriptions | RevenueCat → webhook sets `profiles.tier` |
| Statement reader | Claude API extraction, queued job, confidence score + human review |
| App Store (iOS) | Lance (lance.app) via MCP in Claude Code: builds, signing, TestFlight, submission, rejection fixes, IAP products, listing. Pro plan $40/mo |
| Google Play (later) | EAS Build / Submit (Lance is Apple-only) |
| Design | Design system + approved Basic screens (design canvas); skills `apple-design` + `animate-expo` in `.claude/skills/`. Native SwiftUI considered and declined: staying cross-platform |
| Admin | Separate Next.js app on the same Supabase project |
| Interchange tables | Owner keeps them updated via admin panel |
| Partners & pricing | Added after the foundation is built, via admin panel |

## Phases
0. **Foundation (done in this repo):** schema + RLS + storage policies, seed fee dictionary, engine package with tests, CLAUDE.md.
1. **App shell:** scaffold Expo app, Supabase auth, platform choice (New / Established), Lance connected and first TestFlight build, Lance creates the three subscription products, RevenueCat paywall for tiers, statement upload (camera pages, PDF) to `statements/<uid>/<doc id>/`.
2. **Statement reader:** Edge Function job: download pages → Claude extraction → `line_items` + `statement_summaries` → classify with fee dictionary → confidence → `ready` or `needs_review`. Build a redacted fixture set from many processors and track accuracy.
3. **Breakdown screen + questionnaire:** total volume, total fees, effective rate, four buckets, named junk fees; six questions pre-filled from the statement; early termination fee.
4. **Admin panel v1:** partners and pricing, fee dictionary, interchange tables, review queue, leads.
5. **Savings options:** run engine, store `analyses` + `savings_options`, option cards, referral disclosure, connect-with-provider leads, PDF report.
6. **New Business platform:** analyze quotes/proposals/contracts with the same engine.
7. **Silver:** hardware catalog, feature/integration matrix, local reps by ZIP, 3-year total cost scoring.
8. **Gold:** inbound statement email forwarding, monthly diff and alerts, monthly report, option refresh with savings threshold.

## Open items
- Confirm Lance handles an Expo project's native build (test with a first TestFlight build in phase 1).
- Basic at $0.99/month vs one-time purchase or free.
- Partner list and contracted rate sheets (after foundation).
- Statement email forwarding provider for Gold (e.g. Postmark inbound).
- Surcharge / cash discount compliance note copy.
