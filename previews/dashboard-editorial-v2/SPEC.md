# Dashboard Editorial v2 — 5 Subpages Redesign Spec

- **Branch**: `feat/dashboard-editorial-v2`
- **Reference preview**: `previews/dashboard-editorial-v2/index.html`
- **Files to edit**: `dashboard/index.html`, `dashboard/editorial.css`, `dashboard/editorial.js`
- **Goal**: Redesign all 5 subpages (`AI Answers`, `Rivals & Sources`, `Fix & Rewrite`, `History`, `Settings`) to 100% match the editorial research-report style of `Overview`. Do **not** keep legacy rounded card boxes. Preserve 100% of real backend API bindings, deep links, and existing Settings capabilities.

## Global Visual Rules (Strict)
1. **No box-stacking**: Remove legacy `border + border-radius` grey card containers around content, lists, and explanations. Use frameless page canvas + `1px` hairline dividers (`rgba(255,255,255,0.08)` dark / `rgba(20,19,17,0.10)` light) + generous editorial whitespace. Keep subtle borders/fills only on interactive inputs, buttons, dropdowns, the topbar quota pill, and the bottom floating dock.
2. **Unified editorial header**: Every subpage starts with the same mono uppercase eyebrow + serif/italic mixed display headline + right-aligned compact sub-tabs or summary, strictly aligned to the same container edges as `Overview`.
3. **Color & controls**: Reuse `Overview` Morandi 5-engine colors (ChatGPT sage, Perplexity slate blue, Gemini muted lavender, Google AIO / AI Mode ochre, DeepSeek terracotta) and brand orange `#E8541E`. All pills/badges/buttons must have `white-space: nowrap; flex-shrink: 0`. Numeric columns right-aligned with `font-variant-numeric: tabular-nums`. Keep `>= 108px` bottom padding so the floating dock never overlaps content. Zero horizontal overflow at `390px`.

## 5 Subpages Layout
1. **AI Answers (`Questions` / `Report`)**
   - Editorial header + compact underline sub-tabs (`Questions` / `Report`).
   - Main view: **15 questions × 5 standard engines Morandi dot matrix** (question on left, 5 aligned columns with solid Morandi dot = mentioned / faint hollow dot = not mentioned, right-aligned tabular ratio e.g. `40% (2/5)`, optional Claude excluded from `/5`). Clicking a row expands verbatim AI answers.
   - `Question templates` and `Suggested questions` rendered as frameless two-column hairline sections below.
2. **Rivals & Sources (`Rivals` / `Sources`)**
   - Editorial header + asymmetric 2-column desktop layout (single column at `390px`):
   - Left: frameless hairline brand share bars (own brand highlighted in `#E8541E`) + compact single-line alert / unmeasured-competitors prompt with `Add competitors` and `Run snapshot` actions.
   - Right: top cited domains & full URLs list (tabular counts right-aligned, own domain highlighted in `#E8541E`).
3. **Fix & Rewrite (`Drafts` / `Toolkit` / `Your facts`)**
   - Default tab stays `Drafts` (matching the dock badge count).
   - Editorial staged queue: compact top status strip (`Needs review · Published · Ready to re-test`), numbered hairline rows (`01 / 02 / 03`) with title, related question, status pill, and direct action button; clicking expands draft details/comparison.
   - `Toolkit` and `Your facts` also frameless numbered hairline lists with explicit plan tier badges (`$29 / Monitoring` vs `Growth $99` vs `Team $299`).
4. **History**
   - Editorial header + desktop 2-column split (`300px` minimal snapshot timeline on left with active `#E8541E` left bar, `5 standard engines (+ Claude optional)` label; right column shows selected snapshot details + `Compare two runs` side-by-side / row diff with clear `Mention gained` / `Mention lost` badges). Collapses cleanly to single column at `390px`.
5. **Settings**
   - Editorial header + desktop left chapter nav (`200px` lightweight text links: Brand / Plan & Runs / Connections / Invoices / Team & Developer / Notifications / Security / Help) + right frameless hairline settings form. Keep all existing settings interactive; unlock `Team` and `Developer` for Team tier.

## Verification
- Regress all 33 views at `1440px` (dark & light) and `390px` (dark & light) with isolated fixtures: zero console errors, zero horizontal overflow, zero wrapped pills, zero clipped buttons.
- Do not mix optional Claude into the 5-engine denominator or standard answer totals.
