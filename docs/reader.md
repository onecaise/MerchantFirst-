# Statement reader

The statement reader turns a merchant's card processing statement (a PDF, or photos of its pages) into the numbers the engine works with. It reads the statement with Claude and returns structured data: fee line items, total volume, transaction count and pricing model. Then it scores how much to trust that reading.

| Piece | Where | What it does |
|---|---|---|
| Config | `packages/reader/src/config.ts` | Model names (gatekeeper and reader) and their prices. Override with the `GATEKEEPER_MODEL` / `READER_MODEL` environment variables. |
| Precheck | `packages/reader/src/precheck.ts` | Free checks before any paid call: file type, size, pages, statement keywords, SHA-256. |
| Gatekeeper | `packages/reader/src/gatekeeper.ts` | Page 1 only, to the cheap model: is this a card processing statement? Only "yes" goes on. |
| Limits | `packages/reader/src/limits.ts`, migration `*_read_limits.sql` | Per-user read limits, rejection blocks and the global daily budget. |
| Extraction schema | `packages/reader/src/schema.ts` | Zod schema for what Claude returns, and `toStatementData()`, which turns it into the engine's `StatementData` with every fee classified into a bucket. |
| Prompt | `packages/reader/src/prompt.ts` | Plain instructions: read every page, use cents and basis points, never guess an unprinted number, mark computed amounts `isEstimate`. |
| Claude call | `packages/reader/src/extract.ts` | `extractStatement(client, files, config)`: one streamed request to the reader model, with structured output that matches the schema. The caller passes in the client. |
| Confidence | `packages/reader/src/confidence.ts` | `scoreExtraction()`: a 0–1 score plus reasons. Below **0.85** the statement goes to `needs_review` (CLAUDE.md rule 9). |
| Eval | `scripts/reader-eval/` | Runs the reader on local test statements and reports accuracy. |
| Edge Function | `supabase/functions/read-statement/` | Skeleton of the production job: auth → limits → precheck → gatekeeper → full read → record cost. Not deployed. |

## One document per month

A merchant can add up to 3 months for a steadier average. Each month is its own document: one PDF, or a set of photographed pages. The app calls `uploadStatement` (`apps/mobile/src/upload/storage.ts`) once per month, and each call makes one Storage folder (`statements/<uid>/<document id>/`), one `documents` row and one `read-statement` call. So each month gets its own reservation, passes the limits and the precheck on its own, and counts as one read. When every month is read, Fee Check combines them with the engine's `averageStatements`.

## Before the paid read

Junk uploads would otherwise cost a full Sonnet read each. Every upload passes these steps in order, and each stops it as soon as one says no:

1. **Auth.** A signed-in, non-anonymous user who owns the document. (Before launch: Apple App Attest, so only our app can call it.)
2. **Limits.** `can_read_statement()`, below. If the read is allowed, it is reserved (a `statement_reads` row with status `reserved`), and every later step updates that row. Nothing has been downloaded yet.
3. **Precheck** (free, `precheckStatement`):
   - File type from the file's bytes, not its name: PDF, JPEG, PNG or HEIC.
   - 10 MB at most per document (one month, every file together), and 12 pages at most (a photo counts as one page).
   - PDFs with a text layer must contain at least 2 different statement keywords: interchange, discount, batch, assessment, merchant, Visa, Mastercard, Amex, Discover, settlement, chargeback. Photos and scanned PDFs (less than 100 characters of text) skip this check and go to the gatekeeper.
   - SHA-256 of the upload. If this user already had the identical file read, the earlier result is copied and nothing is paid. If it was turned away by the gatekeeper before, it is turned away again for free.
4. **Gatekeeper** (`runGatekeeper`): page 1 only, to the gatekeeper model (Haiku), at low effort. It answers yes or no with a fixed reason category (`bank_statement`, `invoice_or_receipt`, …), never free text, and each category has its own message for the app (`GATE_MESSAGES`). A refusal or error never counts as yes.
5. **Full read** of every page with the reader model (Sonnet).
6. **Record**: the reserved row gets its final status and estimated cost.

Every rejection comes with a plain-language `reason` / `message` the app can show as is, e.g. "This doesn't look like a card processing statement."

HEIC (the iPhone camera's format) passes the precheck, but the Claude API doesn't accept it. The app converts every photo to JPEG (quality 0.8, longest side at most 2,000 px) before upload, in `apps/mobile/src/upload/prepare-photo.ts`. As a safety net, the Edge Function still turns HEIC away before any paid call. It records that as `failed`, not as a rejection, so an outdated app can't get a user blocked.

## Read limits

Migration `supabase/migrations/20261210120000_read_limits.sql` (not yet applied):

| Rule | Default | Setting |
|---|---|---|
| Full reads per user, last 24 hours | 5 (also for Monitor subscribers) | `free_daily_reads`, `monitor_daily_reads` |
| Full reads per user, last 30 days | 10 free, 15 with Monitor (`has_monitor`) | `free_monthly_reads`, `monitor_monthly_reads` |
| Rejections before a block | 5 inside 24 hours blocks the user for 24 hours | `rejections_to_block`, `rejection_window_hours`, `block_hours` |
| Global daily budget | $25 of estimated spend per UTC day, all users together; then "Reading is busy, try again later." until midnight UTC | `daily_read_budget_cents` (DAILY_READ_BUDGET_CENTS) |

- The settings live in the one-row table `read_limit_settings`, so an admin can change them without a migration. `READ_LIMITS` in `limits.ts` holds the same defaults, and a test fails if the two drift apart.
- Only full reads count toward a user's limits (`read`, `needs_review`), plus reservations still in progress. Reused results don't count, and neither do our own failures. Rejections count toward the block. Every row's cost counts toward the daily budget.
- **Reservations.** `can_read_statement(user, document)` takes a per-user advisory lock, checks the limits and inserts a `reserved` row in one transaction, then returns the row's id. Two uploads at the same moment can't both take the last place. A reservation counts as a read until the Edge Function finishes it. One older than 15 minutes (`reservation_timeout_minutes`) is abandoned: it stops counting toward the user's limits and is marked `failed` the next time that user asks. Its cost still counts toward the daily budget. The function writes the cost so far onto the reservation after each paid call, so an abandoned one still carries what was spent. The lock is per user, so the global budget can still be overshot by reads already in flight when it is reached (a few cents each).
- `statement_reads`: users can read their own rows, and only the service role writes. `can_read_statement()` and `daily_read_cost_cents()` can be called only by the service role.
- Cost is estimated from token usage and the list prices in `config.ts`, added up exactly per upload, then rounded up to whole cents once.
- The migration also caps the `statements` Storage bucket at 10 MB per file and limits it to statement file types.
- `supabase/tests/read_limits_check.sql` checks the limits and the RLS once a database exists.

## Confidence checks

Each failed check takes points off a score of 100:

| Check | Points off | Why |
|---|---|---|
| Card volume is above zero | 60 | No volume means no effective rate. |
| At least one fee was read | 60 | No fees means nothing to analyze. |
| Fees add up to the statement's printed fee total (within $1) | 40 | The strongest sign that a fee was missed or misread. |
| The statement prints a fee total at all | 10 | Without one, the check above can't run. |
| No negative fee lines | 20 | A credit or a misread; a person should look. |
| The pricing model is known | 20 | The savings math needs it. |
| The transaction count is above zero | 10 | Per-item pricing needs it. |

So any one of the first three failing, or any two of the 20-point checks, sends the statement to review. Reasons give only figures and counts, never fee names or other statement text.

## Privacy

Statements are merchant data (CLAUDE.md rule 7).

- Test statements live in `fixtures/statements/`, which is **gitignored**. Never commit one, and never copy one anywhere else.
- Redact before you add one: black out the business name, address, owner, merchant ID, bank account and routing numbers. Leave every fee line, total and the volume and transaction figures visible.
- Give files neutral names (`stmt-01.pdf`, `stmt-02-tiered.pdf`), not business names. The eval prints the file name.
- The eval prints figures and pass/fail only. The Edge Function logs the document id, status and error codes only.
- The statement goes to the Claude API extraction call and nowhere else.

## Add a test statement

1. Redact the statement as above and save it as `fixtures/statements/<name>.pdf`.
2. Work out the right answer by hand from the printed statement, and write it to `fixtures/statements/<name>.expected.json` (format below).
3. Run the eval.

## Expected JSON

All money is **integer cents**: $1,234.56 is `123456`.

```json
{
  "totalVolumeCents": 5000000,
  "totalFeesCents": 142495,
  "buckets": {
    "interchange": 90000,
    "card_brand": 7000,
    "processor_markup": 40000,
    "junk": 5495
  },
  "pricingModel": "interchange_plus",
  "notes": "Interchange-plus. Two junk fees: PCI non-compliance, statement fee."
}
```

| Field | Required | How to fill it in |
|---|---|---|
| `totalVolumeCents` | yes | Total card sales for the period, as printed. |
| `totalFeesCents` | yes | Every fee charged, summed. If the statement prints a fee total, use it. |
| `buckets` | yes (can be `{}`) | Fee totals by bucket. List only buckets you have worked out; each listed one is checked. |
| `buckets.interchange` | | Interchange charges (set by Visa, Mastercard, Discover and Amex; not negotiable). |
| `buckets.card_brand` | | Card brand fees: assessments, NABU, FANF, network access fees and other network fees. |
| `buckets.processor_markup` | | The processor's own pricing: discount rate, per-item, authorization and transaction fees. |
| `buckets.junk` | | Removable fees: PCI non-compliance, statement, annual, monthly minimum, batch, "regulatory", account maintenance, IRS/TIN, non-qualified surcharges. |
| `buckets.unknown` | | Usually leave this out. Include it as `0` to assert that every fee was classified. |
| `pricingModel` | no | `interchange_plus`, `tiered`, `flat_rate`, `subscription` or `unknown`. A mismatch is noted, not failed. |
| `notes` | no | Anything that will help the next person check this file. Don't put merchant details here either. |

Buckets come from the engine's classifier, using the fee dictionary in `supabase/seed.sql` plus its built-in patterns. If a bucket fails because a fee name isn't recognized, add the alias to the fee dictionary; don't change the expected answer to match.

## Running in production

Today the read-statement Edge Function does everything in one request. A full read can take minutes, longer than an Edge Function should hold a request open, so the plan is to split it:

1. **Edge Function (fast, answers the app in a second or two).** Auth, then `can_read_statement()`, which reserves the read. Then the precheck, the reuse of an identical file, and the gatekeeper. If any step says no, it finishes the reservation and answers with the plain-language reason. If all pass, it saves the gatekeeper's cost on the reservation, sets the document to `queued`, and **enqueues** `{ document_id, read_id }` (Supabase Queues / pgmq). It answers "Reading your statement…".
2. **Worker (slow, retries).** It takes a job, re-downloads the files, and does the full read with the reader model. Then it classifies the fees, writes `statement_summaries` + `line_items` in one transaction, and finishes the same reservation with its final status (`read` / `needs_review` / `failed`) and total cost. A 429 or 529 from the API goes back on the queue with backoff instead of failing.
3. **App** shows the reading screen and polls `documents.status` for each month's document (or subscribes to them with Realtime) until every one is `ready`, `needs_review` ("We're double-checking") or `failed`.

Guards that carry over:
- The worker must finish within the 15-minute reservation window. If it can't, it releases the job, and the next attempt checks the limits again.
- The worker only takes jobs whose reservation is still `reserved`, so a job that was already abandoned and counted as failed isn't read twice.
- The daily budget is checked when the read is reserved, not when the worker runs. A long queue can finish a few reads after the budget is reached.
- The worker sends statements only to the Claude API and logs only ids, statuses, error codes and costs (rule 7).

Not built yet: the queue, the worker, and the app's polling.

## Run the eval

1. Put an Anthropic API key in a `.env` file at the repo root (gitignored):

   ```
   ANTHROPIC_API_KEY=sk-ant-...
   ```

2. Run:

   ```
   npm run reader:eval
   ```

For each statement it runs the same precheck and gatekeeper as production and prints whether each passed. A statement production would reject is reported as a failure and not read. For the rest it prints the estimated cost, the confidence score, whether it would go to `needs_review`, the failed-check reasons, and PASS/FAIL for total volume, total fees and each listed bucket (within $1). A summary follows. The exit code is 1 if any statement fails or errors, so CI can use it later.

With no key, or no PDFs in `fixtures/statements/`, it explains what's missing and exits with code 0 without calling the API.

Each run sends every test statement to the API and is billed. Token counts are in the summary.

## Tuning

- Change the prompt in `prompt.ts` and rerun the eval. Keep the prompt free of dates and per-statement values so it stays cacheable.
- Change models in `config.ts` (`DEFAULT_READER_CONFIG`), or for one run: `READER_MODEL=... GATEKEEPER_MODEL=... npm run reader:eval`. The Edge Function reads the same variables. Add the new model's price to `MODEL_PRICES` too; an unknown model is priced as the most expensive one.
- The 0.85 threshold and the check weights live in `confidence.ts`. Tune them against the eval: a statement that passes every figure but goes to review costs an admin's time; one that fails a figure but skips review shows the merchant a wrong number.
