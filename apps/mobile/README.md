# Mobile app (Expo)

Screens so far, all on sample data (`src/data/sample.ts`): Welcome → Add a statement → Reading → Fee Check → Every fee, and Processing quotes.

- Theme: `src/theme` (tokens generated from `docs/design-tokens.json`; run `npm run tokens` at the repo root). No raw hex in components.
- Shared pieces: `src/components` (Text, PrimaryButton, Card, Screen, PressableScale, FeeRing).
- All math comes from `@savings/engine`. Never compute fees or savings in a screen.
- Expo-specific guidance for agents: `AGENTS.md`.

Run: `npx expo start` here, then `i` for the iOS simulator. `react-native-svg` and `expo-haptics` are included in Expo Go; a development build is needed once RevenueCat is added.
