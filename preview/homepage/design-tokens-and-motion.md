# CitMark design tokens and motion

Load `assets/fonts/fonts-v2.css` and `assets/citmark-design.css`. Set `data-cm-theme="light"` on the root and load `assets/citmark-theme.js` in the head to restore an explicit theme before paint. The shared theme script binds buttons with `data-cm-theme-toggle`.

The homepage preview, pricing, English sample report, and diagnosis use `assets/citmark-public.css` and `assets/citmark-public.js` for the four-link header, mobile drawer, and single footer. `assets/citmark-components.css` defines the centered Hero, floating card, split grid, table, form capsule, disclosure, and pricing layouts. The sample report composes the renderer's existing evidence, metrics, forms, and language controls into the workbench.

The pricing cards are shipped as static HTML on both routes. Edit `_templates/citmark-plans.html` and run `python3 scripts/sync-public-plans.py`. Its `--check` option checks both copies. `assets/citmark-plans.js` binds the same Growth price and signup selection on both routes.

| Role | `--cm-*` variables | Usage |
| --- | --- | --- |
| Canvas and surfaces | page, surface, surface-soft, surface-pressed, endcap | Light uses warm white `#FAF9F6` for the canvas and pure white for the workbench and pricing cards. Dark uses charcoal layers. |
| Text and controls | ink, muted, heading-secondary, line, line-strong, line-hover, action, action-text, rail-active | The headline ending uses warm gray in Light and soft silver in Dark. Use rail-active for the moving selection behind tab or radio labels. |
| Brand and evidence | accent, accent-text, accent-tint, accent-line, data-bar | The exact `#E8541E` marks the wordmark period and the five challenger bars. Leaders use ink-gray or silver. Tint and accent text highlight the 68.9% result and Growth badge. |
| Typography | font-head, font-body, font-data | Bricolage Grotesque for headings, Plus Jakarta Sans for body and controls, IBM Plex Mono for data labels. |
| Depth and focus | radius-sm through radius-xl, radius-pill, shadow-surface, shadow-float, focus-width, glow-warm, glow-cool, edge-light | Two low-opacity radial glows sit behind the Dark workbench. The edge light adds a one-pixel highlight at the top. |

## Motion

`assets/citmark-interactions.js` uses the Web Animations API. The shared unit-mass spring samples a damped response with stiffness 180 and damping 18. Keep spring overrides underdamped or critically damped.

| Component | Timing and behavior |
| --- | --- |
| Entrance and scroll | 560 ms spring, 65 ms stagger. Scroll groups reveal once. |
| Workbench tabs and Growth billing | The 450 ms spring moves and resizes a pill behind the selected tab button or radio label. The same pill follows the workbench across its vertical and horizontal layouts. Resize aligns it instantly. |
| Brand mention bars | 420 ms scaleX entrance, staggered by 40 ms per row. It plays when the chart first enters view and on subsequent returns to Mentions. Labels and reported percentages stay in place. |
| Growth price | 400 ms, 12 px spring roll inside a clipped number slot. The billing unit and signup destination update with the selection. |
| Pricing and workflow cards | 180 ms border-color transition on hover. Pricing cards also highlight on keyboard focus within. |
| Comparison and FAQ | 360 ms height animation with native details and summary. |

Reduced motion removes the timed transitions and displays the settled position, full bars, and current price immediately. If the preference changes during playback, the active motion settles. The workbench evidence, both Growth signup destinations, and the native disclosures remain available without JavaScript.
