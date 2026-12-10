# Mobile app (Expo)

Screens so far, all on sample data (`src/data/sample.ts`): Welcome → Add a statement → Reading → Fee Check → Every fee, and Processing quotes.

- Theme: `src/theme` (tokens generated from `docs/design-tokens.json`; run `npm run tokens` at the repo root). No raw hex in components.
- Shared pieces: `src/components` (Text, PrimaryButton, Card, Screen, PressableScale, FeeRing).
- All math comes from `@savings/engine`. Never compute fees or savings in a screen.
- Expo-specific guidance for agents: `AGENTS.md`.

Run: `npx expo start` here and scan the QR code with Expo Go on an iPhone (or `i` for the iOS simulator on a Mac). We test in Expo Go until the Apple Developer account is approved. `react-native-svg` and `expo-haptics` are included in Expo Go; a development build is needed once RevenueCat is added.
