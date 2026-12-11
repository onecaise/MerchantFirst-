# Business Savings — design system

Business Savings reads a merchant's card processing statement, shows exactly what they pay, and ranks real ways to pay less. The people using it run restaurants, shops and service businesses. They are busy and wary of anyone selling payment processing. The interface earns trust by being calm, exact and plain: their real numbers, explained in normal words, with nothing pushing them.

This is a first system, made with no existing brand to build from. There is no logo yet: use the name in plain type (`title` style, `ink`) until one exists. The colors, type and spacing are proposals to react to.

## Principles

1. **The number is the hero.** Each screen leads with one figure (effective rate, monthly fees, yearly savings) in `figure-xl`, with lots of space around it (`space-12`). Everything else supports that number.
2. **One primary action per screen.** Only one `brand` filled button per screen. Everything else is a quiet button (text or outline).
3. **Explain, don't alarm.** Junk fees use `warning` (orange), not red. `danger` is only for errors and Gold alerts about fee increases.
4. **Honest by design.** Every savings figure shows how it was calculated one tap away. A Tap Swipe option carries the same card as everyone else, plus a plain "Tap Swipe is our company" note. Nothing is ever promised as "guaranteed".
5. **Quiet surfaces.** Cards are separated by `line` hairlines and `surface-sunken` backgrounds, not shadows. `shadow-sheet` is only for bottom sheets.

## Voice

- Write like a sharp accountant talking to a friend: short sentences, sentence case, no exclamation marks, no jargon without a plain explanation.
- Do: "You paid $1,424.95 in card fees in October." "This fee pays for nothing. Ask them to remove it."
- Don't: "Unlock massive savings!" "Optimize your merchant services stack." Avoid emoji in the interface.
- Name fees exactly as the statement prints them, then explain them in one sentence (the explanations live in the app's fee dictionary).

## Numbers

- Money: `$1,234.56` everywhere. Drop the cents only on yearly totals of $1,000 or more (`$3,180/yr`).
- Rates: two decimals with a % sign (`2.85%`). Basis points never appear in the interface.
- Figures use tabular numerals (`font-variant-numeric: tabular-nums`) so columns line up.
- Savings are `brand` and start with "Save". Costs are `ink`. Negative savings are never shown, because options that don't save money aren't listed.

## Color

- Ground: `surface` for screens, `surface-sunken` behind groups of cards, `surface-raised` for cards. Divide with `line` and draw control borders with `line-strong`.
- Text: `ink` for primary text and `ink-muted` for secondary. Both pass 4.5:1 on every surface in both themes.
- `brand` (savings green) is for the primary action, money saved and selected states. `brand-soft` goes behind the top savings option.
- **The fee breakdown bar** always uses the same four segments in the same order: `fee-interchange` → `fee-brand` → `fee-markup` → `fee-junk`. They step from darkest to lightest in the light theme so they stay distinguishable without relying on hue. Each segment always has a text label as well. In dark, interchange is a muted mid-grey (the least prominent segment, since nobody can change it) and card brand fees a lighter grey. Disabled buttons use `control-disabled` and `on-control-disabled`; the top quote card uses the `hero` tokens (full brand green in light, a dark green-tinted surface with a brand-green figure in dark).

## Type

One family: the platform system font (SF Pro on iPhone, Roboto on Android). It ships optical sizing and size-specific tracking, so no custom font is needed. Tracking tightens as size grows: `figure-xl` and `title` at -0.02em, `headline` at -0.01em, body text at 0. Layouts scale with Dynamic Type, so never fix a text container's height. `figure-xl` and `figure-md` are for money and rates only. `title` heads each screen, `headline` heads cards, `body` is for reading, `label` is for buttons, fields and fee names, and `caption` is for helper text and assumptions.

## Layout: never plain, never crowded

The owner's rule, from the first review: screens must not feel plain or crowded.

- **One hero per screen.** Each screen has one large visual anchor: an illustration, the fee ring, the big savings card. Everything else is quieter.
- **Show less, one tap deeper.** At most 3 content groups per screen. Details (line items, fee explanations, provider terms) open on tap, never stacked on the first view.
- **One question per screen.** The seven business questions are a sequence of screens, each built to its mockup in `docs/mockups/` (Q1Type.png … Q7Contract.png): a header row with the back chevron, a progress bar and the step counter ("1/7"), a large title, a one-line subtitle, and either large tiles in a 2-column grid (icon top-left, label below) or full-width rows with a radio circle. Never one long form.
- **Tiles and cards over long lists.** Use rounded cards (`radius` 18–28px) on `surface-sunken` for summaries and choices. Grouped lists are for settings-like detail screens only.
- **Brand color in big moments.** The top savings result is a full `brand` card with white text (Apple Card style) and a white capsule button. Use it once per screen at most.
- **Figures in SF Pro Rounded** (`ui-rounded`) at 44–56pt for the hero number.
- **Breathing room:** 28–32px between groups, 24px side margins for titles, and one primary capsule button (54pt) pinned at the bottom.

## iOS patterns (look native, not custom)

The approved mockups in `docs/mockups/` are the visual source of truth: where one differs from this section, the mockup wins (see `DESIGN.md`).

Build with the system's own components, not look-alikes. This is what makes the app feel designed by Apple rather than generated.

- **Navigation:** the native stack with large titles (`title`, 34pt bold, Title Case: "October Fees"). Back is the system chevron in `brand`. No custom headers, with one exception: the question steps use the header row from Q1Type.png (chevron, progress bar, "1/7"), and keep the native swipe back.
- **Detail screens:** inset grouped lists (the Settings look). `surface-raised` sections on `surface-sunken`, 16px side margins, `radius-md` corners, no borders or shadows. Rows are at least 44pt, with 0.5px `line` separators inset from the left.
- **Section headers and footers:** 13pt `ink-muted`, sentence case, 32px from the screen edge. Explanations go in the footer, not in the rows.
- **Choices:** on settings and detail screens, checkmark rows for multi-select, a menu (pop-up button with the ⌃⌄ glyph) for pick-one-of-many, and the native segmented control for 2–4 short options. Question screens and the welcome screen follow their mockups instead: tiles or full-width radio rows with a brand border when selected. Never custom chips.
- **Values:** label left, value right in `ink-muted` (money in `brand` when it's a saving, `warning` when it's a junk fee).
- **Actions:** one prominent capsule button (50pt, `brand`) in a translucent bottom bar. Secondary actions are tinted capsules (`brand` on `brand-soft`) or plain `brand` text rows inside a section ("Connect with …").
- **Icons:** SF Symbols. Rows that open something get a 30pt rounded icon tile in a solid color and a gray disclosure chevron.
- **Text size:** body is 17pt (iOS default) and scales with Dynamic Type.

## Space and shape

The grid is 4px. Screens use `space-6` side margins and cards use `space-4` padding. Buttons are 52px tall pills (`radius-full`) and span the full width at the bottom of the screen. Cards, sheets and the top savings card use `radius-lg`, and pills and choice chips use `radius-full`. Tap targets are at least 44×44.

## Motion and feel

From the apple-design skill (Apple's *Designing Fluid Interfaces*):

- Press feedback starts on touch-down: buttons and cards scale to 0.97 at once and commit on release.
- Use springs, not fixed-duration animations. The default is damping 1.0 (no bounce) with a response of 0.3–0.4s. Bottom sheets use damping 0.8 with a response of 0.3, and bounce only after a flick.
- Every animation can be interrupted: a sheet the person grabs mid-close follows the finger.
- Things leave the way they came. A sheet that rises from the bottom dismisses downward.
- Haptics are only for moments that matter: statement read, option selected, an error. They fire on the same frame as the visual.
- With Reduce Motion on, slides and springs become short cross-fades.
- Navigation and the bottom action bar are translucent material (`surface` at 72% with blur) with content scrolling underneath. A soft edge fade replaces hard divider lines.

## Iconography

1.75px stroke, 24px, rounded caps: SF Symbols on iOS or Lucide in code. Use icons only where they help someone scan (upload sources, fee categories). Never decorate with them.

## Implementation (Expo)

Tokens are generated into the app theme (`apps/mobile/src/theme/tokens.ts`, via `npm run tokens`). Components use theme names only (`colors.brand`, `space.s6`, `radius.md`, and so on), never raw hex or pixel values. Both themes ship from day one and follow the iPhone's appearance setting.
