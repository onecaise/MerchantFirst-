# DESIGN.md: design rules learned from the owner's reviews

Every rule here came from a correction. Follow them exactly; `docs/design-system.md` has the full system.

## 2026-12-08: "it feels very plain and crowded"
The first screens were all-gray grouped lists with every detail on one screen.
- **Rule:** one hero per screen (illustration, fee ring, or the green savings card), at most 3 content groups, and details one tap deeper.
- **Rule:** the six business questions are six screens, each answered with large 2×2 tiles. Never a long form.
- **Rule:** summaries and choices are rounded cards and tiles; grouped lists are only for detail and settings screens.
- **Why:** the owner wants it to feel designed by Apple. Apple's flagship apps (Wallet, Fitness, Apple Card) lead with one big visual and keep each screen sparse.
- **Reference:** the approved screens on the "Business Savings — Basic tier screens" design canvas.

## 2026-12-10: "the mockup wins on visuals"
The first build of the question and consent screens followed a written brief (progress under the header, "2 of 7", rectangular buttons) and drifted from the approved mockups.
- **Rule:** the approved mockups in `docs/mockups/` are now the visual source of truth. They decide layout, hierarchy, spacing, corner radii, button shape and copy. Where one disagrees with a brief or with `docs/design-system.md` on visuals, the mockup wins. Where it disagrees with `docs/spec.md` on content, the spec wins.
- **Rule:** there are seven business questions, not six. Each is answered with tiles (2-column grid, icon top-left, label below) or full-width radio rows, exactly as its mockup shows (Q1Type.png … Q7Contract.png). This replaces the "six screens, 2×2 tiles" detail in the 2026-12-08 entry; the rest of that entry stands.
- **Rule:** the step counter sits in the header row with the back chevron and the progress bar ("1/7"), above a large title and a one-line subtitle.
- **Rule:** buttons are full-width pills. Checkmark rows are for settings and detail screens only.
- **Rule:** overview boards (`Questions 1 to 7.png`, `Details and states.png`) are reference only; `docs/mockups/rejected-v1/` is never followed.
- **Why:** the owner approved those screens; rebuilding from prose loses what made them feel designed.

## 2026-12-11: dark-mode review on an iPhone
The owner found tiles sized to their labels, a footer covering content, text colliding with titles and decoration, a dark-green disabled button and a near-white interchange segment in dark mode.
- **Rule:** grids are equal columns. Each tile is `flexGrow: 1, flexBasis: 0` inside an explicit row (`pairs()`); an odd last tile keeps the left column's width next to a spacer. Never `flexWrap` with percentage bases. Grids fall back to one column at large Dynamic Type (fontScale ≥ 1.35).
- **Rule:** `PressableScale` puts its style on the pressable itself, so layout styles size the touch target. Never wrap a layout style in an inner view.
- **Rule:** the fixed footer floats over a fade (transparent → screen background), and the scroll content is padded by the footer's measured height. Text fields that appear on a choice scroll into view and take focus.
- **Rule:** never pull content up with negative margins under a large title, and never put decoration behind text: decoration takes its own layout space or goes.
- **Rule:** a disabled button is grey on grey (`control-disabled`, `on-control-disabled`), never dimmed brand green.
- **Rule:** a button label is one line. Put names on the card ("Connect", not "Connect with [Partner]").
- **Rule:** question titles are at most 2 lines at default text size, even where a mockup ran to 3. A detail row shows its value; explanations go in a caption under the row title.
- **Rule:** hero figures inside shapes (the ring, the savings card) are sized to fit their space, with `adjustsFontSizeToFit` as the iOS safety net. Text styles cap their growth as iOS does (Large Title 1.76×, body 3.1×): `maxTextScale`.
- **Rule:** in dark mode, the part nobody can change (interchange) is a muted mid-grey, never the brightest segment; the brand hero is a dark green-tinted surface with the figure in brand green, not a full bright-green card.
- **Rule:** Fee Check leads with one plain sentence of money (junk fees a year, or the monthly markup), and the junk fee card sits above the fee grid.
- **Why:** on a real phone in dark mode these read as broken, not designed.
