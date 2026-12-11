# Screenshots

Web build (`npx expo start --web`) at 393×852, 2× pixels, light and dark. Sample data (October statement).
`larger-text/` uses the web preview of Larger Text at its maximum (`?textScale=3.1`, see `apps/mobile/src/theme/text-scale.ts`).

Web differs from iOS in ways that are not bugs in these screens:
- SF Symbols (expo-symbols) don't render on web, so tile icons, back chevrons and status icons are missing.
- The native stack shows a small header title on web, not the iOS large title.
- The font is the browser's system font, not SF Pro, so some labels wrap earlier.
- Upload shows two dev-only "Preview" buttons in its footer.
