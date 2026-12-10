# Approved mockups

Exported from the "Business Savings — Basic tier screens" design canvas (approved by the owner). iPhone 390×844 points, rendered at 2x.
Build screens to match these closely: layout, hierarchy, spacing, corner radii, button shape, copy.

| Mockup | App screen (apps/mobile/src/app) | Notes |
| --- | --- | --- |
| Main.png | index.tsx (Welcome / home) | |
| Upload.png | upload.tsx | "Forward email" is shown as Coming soon (disabled). "Choose from Photos" sits inside the Scan card. |
| (none) | pages.tsx (sheet) | Opens from "N pages added" on Upload: thumbnails in reading order, a native menu per page (Move up, Move down, Retake, Remove). |
| Reading.png | reading.tsx | |
| Breakdown.png | fee-check.tsx | Fee types are a 2×2 grid of cards; junk fee card below; pill-shaped primary button |
| JunkFee.png | fee.tsx (sheet) | Opens from any fee on All line items. Every fee gets its explanation; junk fees also get removal steps and "Copy what to say". |
| LineItems.png | fees.tsx | |
| Q1Type.png … Q7Contract.png, Questions.png (= Q2) | questions/[step].tsx | Progress bar and "1/7" sit in the header row next to the back arrow; question is a large title with a one-line subtitle |
| Review.png | "We're double-checking" state (low-confidence read) | Not built yet |
| CantRead.png | "We couldn't read this" error state | Not built yet |
| Savings.png | quotes.tsx | OUTDATED MODEL: shows v1 estimated savings options. Follow its visual style (green hero card, option cards), but the content is Spec v2 processing quotes. Keep the Tap Swipe label and the ranking note. |
| (none) | consent.tsx | No mockup. Styled to match Questions.png and Review.png: large title, one-line subtitle, cards, pill button. |

**Overview boards (reference only):** `Questions 1 to 7.png` and `Details and states.png` show many screens at once. Where they differ from a single-screen mockup above, the single-screen mockup wins.

**Rejected:** `rejected-v1/` holds the first version, which the owner rejected as "plain and crowded". Never follow it.

Where a mockup and docs/spec.md disagree on content, the spec wins. Where they disagree on visuals, the mockup wins.
