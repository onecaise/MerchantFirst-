# Business Savings App

Reads a business's card processing statement and, for free, shows exactly what it pays and ranks real processing quotes from Tap Swipe and partner processors. Paid: POS Quote (one time) and Monitor (monthly, by card volume).

- Instructions for Claude Code: `CLAUDE.md`
- Product spec (v2): `docs/spec.md` · Build plan: `docs/build-plan.md` · Partner rules: `docs/partner-term-sheet.md`
- Design: `DESIGN.md`, `docs/design-system.md`, `docs/design-tokens.json`

## Layout
```
apps/mobile        Expo app (iOS first). Screens run on sample data until Supabase is connected.
packages/engine    Fee breakdown, quote comparison, ranges, multi-statement (tested)
supabase/          migrations, seed, tests/rls_v2_check.sql
scripts/           gen-tokens.mjs (design tokens → apps/mobile/src/theme/tokens.ts)
```

## Getting started
```
npm install
npm test                  # engine unit tests
npm run typecheck
npm run ios               # Expo dev server; scan the QR code with Expo Go on an iPhone (or press i for the simulator on a Mac)
npm run tokens            # after changing docs/design-tokens.json
supabase start && supabase db reset   # local database with both migrations + seed (needs Docker)
```
