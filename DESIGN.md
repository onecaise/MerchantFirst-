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
- **Rule:** the single-screen mockups in `docs/mockups/` decide layout, hierarchy, spacing, corner radii, button shape and copy. Where one disagrees with a brief or with `docs/design-system.md` on visuals, the mockup wins. Where it disagrees with `docs/spec.md` on content, the spec wins.
- **Rule:** overview boards (`Questions 1 to 7.png`, `Details and states.png`) are reference only; `docs/mockups/rejected-v1/` is never followed.
- **Rule:** buttons are full-width pills. Question steps use the header row from Q1Type.png (back chevron, progress bar, "1/7"), a large title and a one-line subtitle.
- **Why:** the owner approved those screens; rebuilding from prose loses what made them feel designed.
