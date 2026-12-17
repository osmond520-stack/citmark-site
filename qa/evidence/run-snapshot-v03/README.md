# Run Snapshot V03 layout comparison

Original: `CitMark_Run_Snapshot_Variants_V03_2026-12-17.html` (MD5 `8954f3e89c34e7971fb8c8acba85b2cb`).

引擎行与全部计数由选单推导，任意组合成立。

Left: checksum-verified original. Right: dashboard component using the numbers and excerpts taken directly from that exact original frame, not substituted sample values. The two components are captured at the same viewport widths; demo and workspace chrome are excluded. C/1280 is rendered from the original HTML, not a stretched mobile image.

| Reference frame | Render | 1280 px | 390 px |
|---|---|---|---|
| A | Two standards, 43/72 | [Compare](A-1280.webp) | [Compare](A-390.webp) |
| B | All standards and add-ons, 160/288 | [Compare](B-1280.webp) | [Compare](B-390.webp) |
| C | Aggregate-only, 62/108, four selected rows | [Compare](C-1280.webp) | [Compare](C-390.webp) |

No live entitlement or billing was exercised. Current phase-2 `done` includes unsuccessful attempts/dead letters; the renderer never treats it as answers returned. These comparisons are CSS/render evidence, not an accepted snapshot or live answer stream.

Reproduce: `node tests/run-snapshot-v03-visual.test.mjs /path/to/original.html /path/to/output` (Playwright Chromium via qa; optional `CHROME_BIN`).
