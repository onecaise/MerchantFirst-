# Business Savings App — Product Spec v1 (from Owen Necaise, Dec 8 2026)

Business Savings App — Product Spec v1
Dec 8, 2026 · @Someone

Product overview
The app reads a business's credit card processing statement, shows exactly what the business pays, and then offers five real savings options from other companies. Any business that accepts cards can use it.

There are two platforms, each with the same three paid tiers:

New Business — for owners who are just opening or have been open a short time.
Established Business — for owners already processing cards with a statement history.
The Basic tier is the entry point: scan a statement, see the fee breakdown, answer a few questions, get five savings options. Silver and Gold add more and are still being defined (see the section on those tiers).

Plans and pricing
Both platforms use the same three tiers at the same prices. Prices are assumed to be monthly subscriptions until confirmed.

Tier

Price (USD/month)

New Business platform

Established Business platform

Basic

$0.99

Statement or quote scan, fee breakdown, business questions, five savings options

Statement scan, fee breakdown, business questions, five savings options

Silver

$29.99

Hardware and POS matching: guided questions, five system recommendations for a first setup

Hardware and POS matching: guided questions, five upgrade or replacement recommendations

Gold

$59.99

Basic and Silver combined, plus monthly monitoring of fees and equipment once processing starts

Basic and Silver combined, plus monthly monitoring of fees and equipment

A new business may not have a processing statement yet. On that platform, Basic should also accept a processor's quote, proposal or contract and analyze it the same way.

Basic tier user flow
A merchant goes from upload to five savings options in one sitting, ideally under five minutes.

Sign up and choose a platform. New Business or Established Business, then a tier.
Upload the statement. Take a photo of each page, upload a PDF, or forward the statement email. Multi-page statements are supported.
App reads the statement. It pulls every line item into standard fields: volume, transaction count, card types, every fee name and amount.
Show the breakdown. One screen with total card volume, total fees, and the effective rate (total fees ÷ total volume). Fees are split into interchange, processor markup and junk fees, with each junk fee named and explained in plain words.
Ask the business questions. A short form of five or six questions (see that section).
Show five savings options. Each shows the provider, how its pricing works, the projected monthly cost on this merchant's real volume, and the monthly and yearly savings.
Take action. The merchant taps an option to be connected with that provider, or downloads the report as a PDF.
Statement analysis engine
The engine sorts every dollar on the statement into a cost bucket, so the merchant can see what is fixed and what is negotiable. Card brand fees should be a fourth bucket, separate from interchange, so markup isn't overstated.

Bucket

What it is

Negotiable?

Interchange

Set by Visa, Mastercard, Discover and Amex; paid to the card-issuing bank

No

Card brand fees

Network assessments and per-transaction brand fees

No

Processor markup

Everything the processor adds above cost: percentage spread, per-transaction fees, basis points

Yes

Junk fees

Extra fees with little or no service behind them

Yes, often removable

Junk fees to detect (starting list): PCI non-compliance fee, statement fee, annual fee, monthly minimum, batch fee, "regulatory" or "compliance" fee, account maintenance fee, IRS/TIN fee, inflated network or access fees billed above the real brand fee, and non-qualified surcharges on tiered plans.

Pricing models to detect: interchange-plus, tiered (qualified / mid-qualified / non-qualified), flat rate, and membership or subscription pricing. Tiered statements often hide interchange. In that case the engine estimates it from card mix and business type and labels the figure as an estimate.

Data the engine needs:

Current interchange tables from each card brand, updated when the brands publish changes (typically twice a year).
A fee dictionary mapping the many names processors use to standard fee types.
A confidence score per statement. Low-confidence reads go to a human reviewer before results are shown.
Business questionnaire
Six questions, tap-to-answer where possible, with anything the statement already shows filled in for the merchant.

What type of business is it? Picks the industry category that sets interchange rates and which providers fit.
How do customers pay? In person, online, over the phone, by invoice. Card-present and card-not-present sales cost different amounts.
What is the average sale? Small-ticket and large-ticket businesses fit different pricing.
Monthly card volume? Pre-filled from the statement; the merchant confirms.
What equipment or software is used now? POS system, terminal, online store. Decides which providers work without new hardware.
What matters most? Lowest cost, next-day funding, better POS, or passing fees to customers (surcharge or cash discount).
Also ask whether the current processor contract has an early termination fee, so savings options can subtract it.

Five savings solutions
Every savings figure is calculated from the merchant's own statement data and the provider's actual contracted pricing, so the five options are real and can be defended.

How the five are picked:

Filter the partner list to providers that serve this industry, volume, payment mix and equipment.
Run the merchant's real volume, transaction count and card mix through each provider's pricing.
Subtract switching costs: new equipment, setup fees, and the current contract's early termination fee.
Rank by net yearly savings and show the top five.
Each option card shows: provider name, pricing model, projected monthly cost, monthly and yearly savings, one-time switching cost, and what would change for the business (new terminal, funding speed, contract length).

Rules that keep it honest:

If no partner beats current pricing, say so. Don't pad the list to five.
Include a "stay and renegotiate" option that lists the junk fees to ask the current processor to remove.
Disclose plainly that the app may be paid a referral fee when a merchant signs up with a partner.
Partner pricing is kept current through a partner admin panel, with a last-updated date on each partner.
Silver tier: hardware solutions
Silver ($29.99) matches a new or established business to the five best hardware and POS systems for it, based on a guided set of questions. Silver is assumed to include everything in Basic.

Flow:

Choose the goal. First-time setup (New Business) or upgrade or replace the current system (Established Business).
Answer the questions. About 10 to 12 tap-to-answer questions; anything already known from Basic is filled in.
App scores every system in the hardware catalog against the answers.
Show five solutions, ranked by fit and total cost.
Take action. Request a quote or demo, or connect with a local rep or installer.
What the questions cover and how each answer is used:

Factor

What the app asks

How it's used

Price

Upfront budget, monthly budget, buy vs. lease vs. free with processing

Filters systems and calculates 3-year total cost

Business model

Industry; counter, table, mobile, online or appointment sales; number of locations and registers

Sets which system types fit

Current integrations

Accounting, online store, payroll, scheduling, online ordering, inventory tools in use now

Keeps only systems that work with them

Functionality

Must-have features: inventory, tipping, tableside ordering, kitchen display, loyalty, gift cards, employee management, offline mode

Scores feature match

Local support

Need for on-site install, a local rep, and fast repair turnaround

Ranks systems with support near the merchant's ZIP code higher

Processing lock-in

Willingness to switch processors; contract length tolerance

Flags systems that only work with one processor

Existing equipment (Established only)

Terminals, printers, scanners, cash drawers owned now

Credits gear that can be reused

Each solution card shows: system name, hardware included, upfront cost, monthly software cost, required processor and its cost (from the Basic statement data), 3-year total cost, local support available, and the top reasons it fits.

Rules:

Total cost always includes required processing, so a "free" terminal tied to expensive processing doesn't rank above a fairly priced one.
For established businesses, show what moves over (menu, inventory, customer list) and any early termination fee on the current contract.
Needs a hardware catalog with pricing, a feature and integration matrix, and a local rep and installer network by ZIP code, all editable in the admin panel.
Gold tier: full solution with monthly monitoring
Gold ($59.99) combines Basic and Silver and then watches the business every month, so savings found once don't slip away later.

Included: the statement breakdown and five savings options (Basic), the hardware questions and five system recommendations (Silver), and monthly monitoring.

How monthly monitoring works:

Statement comes in automatically. The merchant sets up statement email forwarding or connects the processor's online portal once, so there's no monthly upload. Manual upload stays as a backup.
App compares it with past months. It reads the new statement with the same engine as Basic and checks it against the merchant's history.
Alerts go out right away when something changes (see the table).
Monthly report lands in the app and by email.
Options refresh. The five savings options and five hardware options are re-run, and the merchant is notified only when a better option clears a savings threshold.
What's monitored

Alert when

New fees

A fee appears that wasn't on earlier statements

Rate increases

The processor's markup or per-transaction fee goes up

Effective rate

Total fees ÷ volume rises above the merchant's normal range

Junk fees

A junk fee is added back after being removed

Contract dates

The processor or equipment contract is 60 days from renewal or ending

Equipment

A terminal or POS is near end of support or no longer meets card security standards

Monthly report contents: volume, total fees, effective rate, the month's change versus last month and the 12-month trend, money saved since joining, any alerts, and the current best savings and hardware options.

New Business platform: monitoring starts with the first processing statement. Until then, Gold gives the Basic quote review and the Silver setup recommendations.

Technical build notes
The core build is four parts: the mobile app, the statement reader, the pricing engine and an admin panel.

Apps: iOS, Android and web from one cross-platform codebase (React Native or Flutter).
Statement reader: OCR plus an AI extraction step that turns any processor's layout into standard fields. Build a test set of real statements from many processors to measure accuracy.
Pricing engine: the interchange tables, fee dictionary and partner pricing, kept in a database the admin can update without a new app release.
Admin panel: manage partners and their pricing, review low-confidence statements, track leads sent to each partner and referral payouts.
Security: statements show merchant IDs, bank deposit details and business names. Encrypt files at rest and in transit, let merchants delete their uploads, and plan toward a SOC 2 audit.
Billing: App Store and Google Play subscriptions for in-app sign-ups, with optional web billing.
Reports: a downloadable PDF of the breakdown and the five options.
Business and compliance considerations
At $0.99, Basic works as a lead source rather than a profit center. App stores keep 15–30% of subscription revenue, so most Basic income will come from partner referral fees.

Conflict of interest: if Tap Swipe is one of the five options, say so on the screen and rank it by the same math as everyone else. Merchants will trust the app only if the ranking is neutral.
Savings claims: every figure should trace back to the statement and the partner's pricing, with assumptions shown. Avoid guaranteed-savings language unless it is backed in writing.
Referral disclosure: a plain-language notice that the app may be paid by partners.
Surcharging and cash discount: card brand rules and some state laws limit these, so those options need a compliance note.
Privacy: a privacy policy covering statement data, and partner agreements that limit what partners can do with merchant data.
IP: the patent search is under way; have the developer sign an NDA and an IP assignment before the build starts.