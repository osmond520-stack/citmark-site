# Public site polish: acceptance evidence

Base: `db82d7ab152e20acbd7cb19cf199dde6f53ee3e4` (main, after #462). These are local Chromium screenshots from the branch, not a production deployment.

## Scope and screenshots

| Area | Result | Evidence |
| --- | --- | --- |
| Public engine copy | Standard: ChatGPT, Gemini, Google AIO / AI Mode (one seat), Perplexity, Bing AI Mode. The optional pool remains Grok, DeepSeek, Meta AI, Claude Haiku; no Sonnet was added. `llms.txt` says “Up to 5 brands.” | [Diagnosis](diagnosis-engines.jpg) · [Tools](tools-engines.jpg) · [Leaderboard](leaderboard-engines.jpg) |
| Footer | Methodology now uses the same public footer structure and existing styles. Terms, Privacy, Refund Policy, Affiliate Program and support email were verified. FAQ and Free Snapshot are blocked by #439. | [Methodology](methodology-footer.jpg) |
| Pricing table | At 360 and 390 px, Chrome reported no split text tokens and no document-level horizontal overflow. At 360 px, the table's own scroll area is 1 px wider than its viewport. At 768 px, the original desktop table rules still apply. No table text, numbers or shared table markup changed. | [360 px](pricing-table-360.jpg) · [390 px](pricing-table-390.jpg) |
| Mobile menu | Tested at 390 px: scrolled to 700 before opening; the document was scroll-locked while open; all pages returned to 700 on close. Free Snapshot was the unchanged control. | [Home before](menu-home-before.jpg) / [open](menu-home-open.jpg) / [closed](menu-home-closed.jpg) · [Pricing before](menu-pricing-before.jpg) / [closed](menu-pricing-closed.jpg) · [Help before](menu-help-before.jpg) / [closed](menu-help-closed.jpg) · [Free Snapshot before](menu-free-snapshot-before.jpg) / [closed](menu-free-snapshot-closed.jpg) |
| Checkout error placement | Mocked 503 locally. The original error text stayed unchanged and did not overlap the $29 Growth credit. No live checkout or payment. | [Mobile failure state](diagnosis-mocked-checkout-error.jpg) |
| Smaller fixes | Balanced the Diagnosis hero heading without changing its words; normalized the email placeholder on home, login and signup. Reused footer already has slash-terminated Terms/Privacy links. The sample had 29 rendered buttons and zero lacking both text and an accessible-name attribute; no audio or sample code changed. | Source diff |

/r/ alone overrides the legacy report shell background to the public light surface `#FAF9F6`. No other page background, dark gray text or light heading color was changed.

## Boundaries and checks

- #439, #440, #446, #441 and #419 were still open. FAQ/Free Snapshot footer markup and Free Snapshot's Turnstile retry would modify #439-protected files; those changes and their requested screenshots are intentionally omitted. Existing Help optional-engine copy is also protected. The free email test wording is untouched.
- Every one of the 36 leaderboard HTML files differs only in the present-day standard-engine promotional sentence. No historical score, date or measured-engine record changed. The three leaderboard templates received the same product-copy correction for future builds.
- Static check of 69 changed HTML files: 0 missing local link targets, 0 English-facing CJK matches outside script/style/comments, 0 stale standard-engine list matches. This does not assert third-party URLs or protected pages were repaired.
- Tools page differs from main in its one authorized engine sentence only; the restored “Site and markup tools” section and links are byte-for-byte unchanged. No protected-file changes, diagnosis robots/sitemap changes, issue comments, deployment or merge.
- Repository plan sync checker reports pre-existing archived `preview/homepage/index.html` divergence. This PR leaves the shared comparison block and those archived files unchanged.
