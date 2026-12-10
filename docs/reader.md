# Statement reader

The statement reader turns a merchant's card processing statement (a PDF, or photos of its pages) into the numbers the engine works with. It reads the statement with Claude and returns structured data: fee line items, total volume, transaction count and pricing model. Then it scores how much to trust that reading.

| Piece | Where | What it does |
|---|---|---|
| Extraction schema | `packages/reader/src/schema.ts` | Zod schema for what Claude returns, and `toStatementData()`, which turns it into the engine's `StatementData` with every fee classified into a bucket. |
| Prompt | `packages/reader/src/prompt.ts` | Plain instructions: read every page, use cents and basis points, never guess an unprinted number, mark computed amounts `isEstimate`. |
| Claude call | `packages/reader/src/extract.ts` | `extractStatement(client, files)`: one streamed request to the current Sonnet (`READER_MODEL`), with structured output that matches the schema. The caller passes in the client. |
| Confidence | `packages/reader/src/confidence.ts` | `scoreExtraction()`: a 0–1 score plus reasons. Below **0.85** the statement goes to `needs_review` (CLAUDE.md rule 9). |
| Eval | `scripts/reader-eval/` | Runs the reader on local test statements and reports accuracy. |
| Edge Function | `supabase/functions/read-statement/` | Skeleton of the production job: Storage → reader → `line_items` + `statement_summaries`. Not deployed. |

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

## Run the eval

1. Put an Anthropic API key in a `.env` file at the repo root (gitignored):

   ```
   ANTHROPIC_API_KEY=sk-ant-...
   ```

2. Run:

   ```
   npm run reader:eval
   ```

For each statement it prints the confidence score, whether it would go to `needs_review`, the failed-check reasons, and PASS/FAIL for total volume, total fees and each listed bucket (within $1). A summary follows. The exit code is 1 if any statement fails or errors, so CI can use it later.

With no key, or no PDFs in `fixtures/statements/`, it explains what's missing and exits with code 0 without calling the API.

Each run sends every test statement to the API and is billed. Token counts are in the summary.

## Tuning

- Change the prompt in `prompt.ts` and rerun the eval. Keep the prompt free of dates and per-statement values so it stays cacheable.
- Change the model in one place, `READER_MODEL` in `extract.ts`. The eval and the Edge Function both read it.
- The 0.85 threshold and the check weights live in `confidence.ts`. Tune them against the eval: a statement that passes every figure but goes to review costs an admin's time; one that fails a figure but skips review shows the merchant a wrong number.
