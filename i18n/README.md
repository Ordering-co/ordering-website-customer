# i18n — Web Marketplace (implementation notes / implementation notes)

Source of truth for UI translation keys used by this app (`useLanguage` / `t('KEY', 'fallback')`).

## Single source of truth for locales

[`config.json`](./config.json) defines product metadata and locales:

```json
{
  "product": "website",
  "prefix": "WEBSITE_",
  "sourceLanguage": "en",
  "supportedLocales": ["es", "fr", "it", "de", "pt", "da", "nl", "ar", "el", "bg", "tr"],
  "catalogPath": "i18n/translations.json"
}
```

- **`sourceLanguage`**: English base (from code fallbacks).
- **`supportedLocales`**: non-English locales that must be present in the catalog. Adding a language later (e.g. `"ja"`) only requires editing this array; `generate` / `verify` / the translate skill read it dynamically.
- **`prefix` / `product`**: applied at API sync time (`pnpm i18n:sync`), not stored on catalog keys.

## Catalog

[`translations.json`](./translations.json) — multi-locale SoT:

```json
{
  "ADD_TO_CART": {
    "en": "Add to Cart",
    "es": "Agregar al carrito"
  }
}
```

Keys are **unprefixed**. Placeholder tokens (`_attribute_`, `_NUMBER_`, `%s`, etc.) must be preserved verbatim in every locale.

### Orphan keys

Keys that exist in the catalog (or later in the DB) but are no longer referenced in code are **kept on purpose**. Sync will not delete them from the database (avoids accidental data loss). `verify` reports orphans as warnings only. A future cleanup / soft-delete ticket can address them.

## Commands

```bash
pnpm i18n:generate                         # scan code → refresh en + merge translations.json + CSV
pnpm i18n:verify                           # fail if keys/locales incomplete or English drifts
pnpm i18n:missing --summary
pnpm i18n:missing --limit 40 --write i18n/batch-missing.json
pnpm i18n:apply-batch i18n/batch-filled.json --strict
pnpm i18n:sync                              # dry-run (default; no HTTP)
pnpm i18n:sync:live                         # writes to the API: CI does it on main (see Sync); don't run it by hand
node i18n/sync.cjs --dry-run --dump-dir i18n/sync-dumps
```

`verify` loads locales from `config.json`. It fails when:

1. Code uses a static `t('KEY')` missing from the catalog.
2. Catalog English does not match the code scan (when a static fallback exists).
3. Any `supportedLocales` entry is missing or empty for a key (except `runtime_variable_fallback` keys with no static English).
4. A catalog value differs from [`glossary.json`](./glossary.json): the order-flow terms (Pickup, Delivery, Cash…) reviewed by a person. The live sync sends the catalog to the API, so a bad bulk fill reaches every store; edit the glossary only on purpose.
5. A `t(<not a literal>)` call is not listed in [`dynamic-t-calls.json`](./dynamic-t-calls.json) (see [Names that come from the API](#names-that-come-from-the-api)).

### Developer flow (definitive DX)

| Step | Who | Manual? |
|------|-----|---------|
| 1. Code UI with `t('KEY', 'English fallback')` | Dev | Yes |
| 2. Commit | Husky runs `i18n:generate` and stages catalog | No |
| 3. `/translate-keys` until locales complete | Cursor / Claude Code | **Yes (only agent step)** |
| 4. Open PR | CI: `check-generated` + `verify` | No |
| 5. Merge to `main` | CI `i18n Sync` (only if the push touches `i18n/**`): verify, dry-run, then `--live` | No |

Local helpers (usually unnecessary): `pnpm i18n:generate`, `pnpm i18n:check-generated`, `pnpm i18n:missing --summary`, `pnpm i18n:verify`, `pnpm i18n:sync`.

### Filling locales (translate-keys skill)

Same skill is installed for **Cursor and Claude Code** (keep both copies in sync when editing):

| Tool | Path |
|------|------|
| Cursor | [`.cursor/skills/translate-keys/SKILL.md`](../.cursor/skills/translate-keys/SKILL.md) |
| Claude Code | [`.claude/skills/translate-keys/SKILL.md`](../.claude/skills/translate-keys/SKILL.md) |

Invoke with `/translate-keys` or ask the agent to run it:

1. Export a batch of incomplete keys (`i18n:missing`). Runtime-variable keys are skipped automatically.
2. Fill **every** `missingLocales` entry for **every** key in the batch (no skips).
3. Apply with `i18n:apply-batch --strict`.
4. Repeat until `i18n:verify` passes.

Target languages always come from `config.json` `supportedLocales` — never hardcode the list in prompts.

## Legacy CSV

`generate` still writes:

| File | What |
| -- | -- |
| `lang_keys.csv` | English export: `key,value,source,note` |
| `lang_keys_conflicts.csv` | Keys with multiple English fallbacks in code |
| `typos_fixed.csv` | Historical typo log (not regenerated) |

Prefer `translations.json` for ongoing work. CSV remains for reference / transitional imports.

## Local E2E walkthrough (before Phase 6)

Step-by-step what to run and what you should see: **[LOCAL_E2E.md](./LOCAL_E2E.md)**.

One-shot 2-key demo (generate → fill → apply → sync dry-run):

```bash
pnpm i18n:demo-e2e
```

## Sync to api-core

[`sync.cjs`](./sync.cjs) builds chunked payloads for:

`POST /{version}/system/bulks/translations`
Header: `X-Translation-Sync-Key-X` (dedicated sync secret)

- Prefixes keys with `config.prefix` (`ADD_TO_CART` → `WEBSITE_ADD_TO_CART`)
- Puts English in `value`; puts non-empty `supportedLocales` into `langs` (empty slots omitted)
- Chunks of ≤500 keys (api-core contract max)
- **Default is dry-run** (no HTTP).


For local live runs, copy [`i18n/.env.example`](./.env.example) to `i18n/.env` (gitignored). `sync.cjs` loads it automatically.
### Live env (what the CI uses; the api-core endpoint is merged)

```bash
# Generate once: php -r 'echo bin2hex(random_bytes(32)),"\n";'
# Store same value as api-core TRANSLATION_SYNC_API_KEY
export ORDERING_API_BASE_URL=https://apiv4.ordering.co
export ORDERING_API_VERSION=v400          # optional
export ORDERING_TRANSLATION_SYNC_KEY=...  # api-core TRANSLATION_SYNC_API_KEY
pnpm i18n:sync:live
```

### Workflow

`.github/workflows/i18n-sync.yml`:

| Trigger | Behavior |
|---------|----------|
| `push` to `main`/`production` with `paths: ['i18n/**']` | `verify` → dry-run → **live** if secrets exist (else skip live) |
| `workflow_dispatch` mode=`dry-run` | verify + dry-run |
| `workflow_dispatch` mode=`live` | verify + dry-run + live (fails if secrets missing) |

Secrets for live: `ORDERING_API_BASE_URL`, `ORDERING_TRANSLATION_SYNC_KEY` (optional `ORDERING_API_VERSION`). They are configured: every push to `main` that touches `i18n/**` sends the whole catalog to the API, and the job log ends with `OK live sync complete. created=… updated=… skipped=…`. A push that does not touch `i18n/**` sends nothing, and a key missing from the catalog never reaches the API. Run `pnpm i18n:sync` (dry-run) locally to see what would be sent; never run `:live` from a branch.

## CI verify

`.github/workflows/ci.yml` job **i18n Verify** (required by Quality Gate):

1. `node i18n/check-generated.cjs` — catalog must match a fresh code scan
2. `node i18n/verify.cjs` — every non-runtime key has every `supportedLocales` value

No LLM. No API sync in that job. Incomplete locales block merge.

## Names that come from the API

Taxes, fees, offers, payment methods, order states and business types arrive from the API as a `name`, and the API sends a bare key (`DELIVERY_TAX`) when its own dictionary has no text for it. A `t(tax.name…)` call cannot be catalogued (its key is not a literal), so the key reached the checkout as it was.

One rule for all of them: `labelFromApi(t, name)` in [`src/ui/utils/labelFromApi.js`](../src/ui/utils/labelFromApi.js).

1. It looks the name up in the dictionary by its normalized key (`Delivery tax` and `DELIVERY_TAX` are both `DELIVERY_TAX`; a third argument gives another key, e.g. a payment method's gateway).
2. With no dictionary text, it shows the readable name: `DELIVERY_TAX` becomes `Delivery tax`, a name that is already text stays. It never shows a key.

To translate a name the API sends, add its key to `DYNAMIC_ADDED` in [`scanKeys.cjs`](./scanKeys.cjs) with the English text, then `pnpm i18n:generate` and fill the locales (the keys api-core puts on the bill itself are there already).

`verify` (and so the CI) fails on any other `t(<not a literal>)` call in `src/` (the submodule and tests are out of scope). A file with one that is really a closed set or a table of literals goes in [`dynamic-t-calls.json`](./dynamic-t-calls.json) with its `count` and a `reason`; a file listed as «Pending» should move to `labelFromApi` when it is next touched, lowering its count (verify warns when a count is higher than what remains).

## Scope & method

Scans all `t('KEY', …)` calls across `src/` (app **and** `src/@/components` submodule). A call whose key is not a literal (`t('DAY' + n)`, `t(tax.name)`) is not catalogued: it is either one of the `DYNAMIC_ADDED` keys or fails `verify` as above.

Do not edit the submodule from this repo for string fixes; open PRs in [ordering-components](https://github.com/Finitless-com/ordering-components) when needed.
