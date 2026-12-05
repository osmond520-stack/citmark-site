# CitMark QA gate

Static, visual, and functional checks for every pull request. The site itself stays a static site. Test dependencies live only in this directory.

## Run locally

```bash
cd qa
npm ci
npx playwright install chromium
npm run gate
```

`npm run gate` serves the repository on a local static server (clean URLs, `/r/*` rewritten to `/r/index.html`, missing paths served as `404.html`) and runs the static, visual, and functional checks. The aggregate step applies `baseline/known-failures.json`.

One check:

```bash
npm run check -- A-02
```

Against production, for the weekly sweep:

```bash
npm run gate -- --base-url https://citmark.com
```

Vale 3.11.2 is downloaded by CI and checked with sha256 `bd46b20b63074e82e9c7bc2ef816a80a2ef0bbcca257e2ad635e7374dbc1c39c`. Point `VALE_BIN` at the binary for a local run. LanguageTool is the `erikvl87/languagetool:6.6-dockerupdate-2` service in CI (`LANGUAGETOOL_URL`, default port 8010). That tag is LanguageTool 6.6 rebuilt on a Java 17 JRE; the plain `6.6` tag ships Java 11 and cannot load the 6.6 classes. Without it, T-03 records a single warning and does not invent grammar errors.

## What fails the pull request

The required check is the single job `qa-gate`. It fails when a result is not in the baseline, when a baseline entry no longer fails, when the baseline or an allowlist grows versus the base branch without the `qa-baseline-approved` label, or when an upstream job fails. Turning that job on as a required status check is a repository setting. This workflow does not change branch protection.

`data/facts.json`, the baseline, thresholds, allowlists, the glossary, and this workflow are listed in `CODEOWNERS` for `@osmond520-stack`. That review rule applies only after "Require review from Code Owners" is enabled.

## Background color (L-19)

Computed `background-color` is compared as exact 6-digit hex. `#F4F1EA` does not match `#F4F4F1`. In-scope elements are `html`, `body`, the site header and footer, and full-width bands, at 1440 and 390. A link to `/assets/*.css` with no version or hash query fails the same check. Pages that still fail on this commit are in the baseline until the background fix lands.

## Terminology

`glossary.json` is `confirmed`. Canonical names:

- Free public snapshot — 3 questions × 3 engines (ChatGPT, Perplexity, Gemini)
- Free email test — 1 question × 5 engines × 3 rounds

Visible copy may not say `teaser`, `free check`, or `free trial` for these concepts. T-05 fails on those phrases. Occurrences that already shipped are ratchet entries in the baseline. A new occurrence fails the gate.

## Baseline

`baseline/known-failures.json` is one JSON object per line, sorted by check, page, and key. Do not add an entry to hide a defect you just introduced. Delete an entry when you fix the defect. The aggregate job rejects a stale entry with `stale baseline entry — delete it`.
