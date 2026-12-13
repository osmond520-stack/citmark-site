# CitMark QA gate

Static, visual, and functional checks for the marketing site. The site itself stays a static site. Test dependencies live only in this directory.

QA runs in two layers:

- `qa-gate` — the pull request job. It scans only the files the pull request changed and is meant to finish in a couple of minutes.
- `qa-nightly` — the full scan. It runs every static, visual, and functional check over the whole site and reports into one tracking issue.

## Run locally

```bash
cd qa
npm ci
npx playwright install chromium
npm run gate
```

`npm run gate` serves the repository on a local static server (clean URLs, `/r/*` rewritten to `/r/index.html`, missing paths served as `404.html`) and runs the static, visual, and functional checks. The aggregate step applies `baseline/known-failures.json`.

The pull request layer on its own:

```bash
node bin/gate.mjs --suite pr --base origin/main
```

`--base` takes any commit or ref. Without it the gate uses `QA_BASE_SHA` and then falls back to `origin/main...HEAD`; if none of them resolve it prints an error and exits 1 — it never passes silently. The `pr` suite also runs `node bin/self-test.mjs` (`npm run self-test`), which covers the checkers and the PR-scope logic.

One check:

```bash
npm run check -- A-02
```

Against production, for the weekly sweep:

```bash
npm run gate -- --base-url https://citmark.com
```

Vale 3.11.2 is downloaded by CI and checked with sha256 `bd46b20b63074e82e9c7bc2ef816a80a2ef0bbcca257e2ad635e7374dbc1c39c`. Point `VALE_BIN` at the binary for a local run. LanguageTool is the `erikvl87/languagetool:6.6-dockerupdate-2` service in CI (`LANGUAGETOOL_URL`, default port 8010). That tag is LanguageTool 6.6 rebuilt on a Java 17 JRE; the plain `6.6` tag ships Java 11 and cannot load the 6.6 classes. Without it, T-03 records a single warning and does not invent grammar errors.

## Layer 1 — the pull request gate (`qa-gate`)

Triggers on `pull_request` to `main` (opened, synchronize, reopened, labeled, unlabeled). There is no push trigger and no comment on the pull request: the failure digest goes to the job summary (`$GITHUB_STEP_SUMMARY`, the same text as `qa/out/qa-report.md`) and `qa/out` is uploaded as the `qa-results` artifact for 7 days. The job has `contents: read` only and a 10 minute timeout.

What it runs:

- `git diff --name-only --diff-filter=ACMR <base>...HEAD`. Deleted files are not scanned; a changed page that links to a page deleted in the same pull request fails A-01, because the link target no longer resolves.
- The whole site is loaded once (~6 s) so link targets, anchors, assets, the sitemap, and the header/footer canon are all known, but only the changed `.html` pages are scanned.
- Vale (T-02) only on the extracted text of the changed English pages.
- The self-test.
- The baseline evaluation, scoped: only entries whose check ran in this mode **and** whose page is a changed page — or page-less entries of a site-wide check that ran — can be stale. Baseline growth, weakened thresholds, allowlist growth, and the `qa-baseline-approved` label work exactly as in the full run.

What it skips: A-03 (asset magic bytes), A-05 (external links), the Playwright layout/background/functional suites, the deploy preview, and every page the pull request did not touch. T-03 runs but has no LanguageTool service in this job, so it records one warning. A pull request that touches only non-site files (documentation, evidence screenshots) runs the self-test and nothing else.

Changed stylesheets are checked too: every relative or root-relative `url(...)` target must exist on disk (A-02, page is the stylesheet URL), and stylesheets under `assets/` must declare the exact token hexes (L-19). Changed `.js` files are listed in the summary and are not checked.

The A-02 stylesheet row is the row the full run produces for the same file, so a nightly baseline entry matches it. The L-19 declared-token row on `/assets/*.css` exists only in the PR gate — the full run reads declared tokens out of page HTML, not out of stylesheet files — so it can never be baselined by a nightly refresh: a pull request that touches a drifting stylesheet has to fix the token.

A change under `qa/**`, `scripts/**`, `data/**` (other than the facts files) or `.github/workflows/**` runs the self-test and the scoped scan; it does not re-scan pages the pull request did not touch.

Check-to-scope table:

| Check | Scope in the PR gate | Runs when |
| --- | --- | --- |
| A-01 internal links | changed pages | always; `sitemap.xml` / `llms.txt` rows only when that file changed |
| A-02 assets | changed pages, changed `.css` `url(...)` targets | always |
| A-04 anchors | changed pages, targets looked up on the whole site | always |
| A-06 meta and SEO | changed pages | always; `sitemap.xml` rows only when `sitemap.xml` changed |
| A-07 `llms.txt` | site-wide | only when `llms.txt` or `data/facts.json` changed |
| T-01 CJK and hreflang | changed pages (`/zh/` and the Chinese `/guide/` pages stay exempt, exactly as T-01 decides) | always |
| T-02 Vale spelling and style | changed English pages only | always |
| T-03 grammar | changed English pages | always (no LanguageTool service: one warning) |
| T-04 … T-09 | changed pages, plus changed `.js` (T-08) | always |
| T-06 banned names | changed pages, plus changed `.md` / `.txt` / `.xml` | always |
| F-01 facts schema | site-wide | only when `data/facts.json` or `data/facts.schema.json` changed |
| F-02 … F-05 prices, plans, math, phrasing | changed pages, plus changed `.md` / `.txt` / `.xml` | always |
| F-06, F-07 | changed pages | always |
| F-08 header and footer | changed pages, canon computed over the whole site | always |
| L-19 background tokens | changed pages, plus changed `assets/*.css` | always |
| A-03, A-05, L-*, X-* | not run | nightly only |

A change to `data/facts.json` re-validates only the changed pages in the PR gate; the nightly re-validates the whole site against the new facts.

## Layer 2 — the nightly full scan (`qa-nightly`)

Runs on `schedule` (`0 19 * * *`, 03:00 Asia/Shanghai) and on `workflow_dispatch` with the boolean input `refresh_baseline` (default `false`). It never runs on a pull request. Permissions are `contents: read` and `issues: write`; the concurrency group is `qa-nightly` and a running scan is never cancelled; the timeout is 45 minutes.

It runs the full previous pipeline: the LanguageTool service container, Vale, Node 22, `npm ci`, Playwright Chromium, then `npm run gate -- --no-exit` so the artifacts are always produced. The verdict comes from the evaluation, not from a Playwright crash.

- `node bin/nightly-report.mjs` writes `qa/out/nightly-digest.md`: date and commit, runtime, per-suite totals, the new failures versus the baseline (top 30, grouped by check id then page), the stale entry count (information only), the run and artifact links, and how to refresh the baseline. The body stays under 60000 characters.
- The `QA nightly report` issue is then created (with the `qa-nightly` label, created if missing) or its body is replaced. The workflow never comments on a pull request, never comments on the tracking issue, and refuses to touch issue #109.
- `qa/out` is uploaded as `qa-nightly-results` (14 days).
- The job ends red after the issue update and the upload when `evaluation.unmatched` is not empty, and green otherwise.

## How to refresh the baseline

1. Run the `qa-nightly` workflow with `refresh_baseline=true`.
2. Download the `qa-baseline-refreshed` artifact (`known-failures.json`).
3. Commit it over `qa/baseline/known-failures.json` in a pull request labeled `qa-baseline-approved`.

The refresh runs the gate with `--accept --baseline-out qa/out-refresh/known-failures.json`, so the committed baseline is never rewritten by CI and the evaluation of that run is unchanged.

## What fails the pull request

The required check is the single job `qa-gate`. It fails when a finding on a changed page is not in the baseline, when a baseline entry that the scoped run covered no longer fails (`stale baseline entry — delete it`), when the baseline or an allowlist grows versus the base branch without the `qa-baseline-approved` label, when a threshold is weakened, or when the self-test throws. New failures are printed in the job log and written to the job summary with check id, page, and detail. Making `qa-gate` a required status check is a repository setting; these workflows do not change branch protection.

`data/facts.json`, the baseline, thresholds, allowlists, the glossary, and these workflows are listed in `CODEOWNERS` for `@osmond520-stack`. That review rule applies only after "Require review from Code Owners" is enabled.

## Background color (L-19)

Computed `background-color` is compared as exact 6-digit hex. The approved palette is the design system in `assets/citmark-design.css`: canvas `#FAF9F6` (dark homepage canvas `#101014`), paper `#FFFFFF`, soft surfaces `#F6F6F7` and `#F1F1F4`, ink bands `#141311`, dark surfaces `#18191F`, `#13141A` and `#1B1D26`. The retired canvas `#F4F4F1` and `#F4F1EA` fail. Declared tokens must be one of the approved values (`TOKEN_HEX` in `checks/static/l19-bg.mjs`). `color(srgb …)` values are converted to hex first. In-scope elements are `html`, `body`, the site header and footer, and full-width bands, at 1440 and 390. A link to `/assets/*.css` with no version or hash query fails the same check. Pages that still fail on this commit are in the baseline until the background fix lands.

## Terminology

`glossary.json` is `confirmed`. Canonical names:

- Free public snapshot — 3 questions × 3 engines (ChatGPT, Perplexity, Gemini)
- Free email test — 1 question × 5 engines × 3 rounds

Visible copy may not say `teaser`, `free check`, or `free trial` for these concepts. T-05 fails on those phrases. Occurrences that already shipped are ratchet entries in the baseline. A new occurrence fails the gate.

## Baseline

`baseline/known-failures.json` is one JSON object per line, sorted by check, page, and key. Do not add an entry to hide a defect you just introduced. Delete an entry when you fix the defect. The aggregate job rejects a stale entry with `stale baseline entry — delete it`; in the PR gate that applies only to entries the scoped run covered.
