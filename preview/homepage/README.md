# CitMark homepage preview

From the frontend repository root, run `python3 -m http.server 8765 --bind 127.0.0.1` and open [the homepage preview](http://127.0.0.1:8765/preview/homepage/). The preview is an English candidate for the landing page. The path keeps it separate from the active homepage PRs. Before promoting it to the root, reconcile the current homepage's authentication entry, analytics, and commercial links with the accepted PRs. The preview carries a noindex directive.

## Design tokens

Load `assets/fonts/fonts-v2.css` and `assets/citmark-design.css`. The `--cm-*` properties are shared by the landing, and ready for individual adoption by the report, checkout, dashboard, and repair checklist.

| Role | Variables | Use |
| --- | --- | --- |
| Color | page, surface, surface-soft, surface-pressed, ink, muted, line, line-strong, action, action-text, endcap | White canvas and ink action in Light. Charcoal layers and a near-white action in Dark. |
| Brand and data | accent, accent-text, data-bar, data-bar-soft | Use the exact brand orange for the wordmark period. Use the contrast-adjusted orange for key numbers. |
| Type | font-head, font-body, font-data | Bricolage Grotesque for headings, Plus Jakarta Sans for body and controls, IBM Plex Mono for data labels. All hosted with the site. |
| Shape and elevation | radius-sm through radius-xl, radius-pill, shadow-surface, shadow-float, focus-width | Dense controls, content panels, floating workbench, and visible keyboard focus. |

Set `data-cm-theme="light"` on the root. The small head script restores an explicit choice before paint, persists it for the same origin, and binds buttons with `data-cm-theme-toggle`. The default is light.

## Motion

`assets/citmark-interactions.js` uses the Web Animations API. The unit-mass spring samples a damped response with stiffness 180 and damping 18 over 560 ms. Keep custom spring overrides underdamped or critically damped. Entry content uses a 65 ms stagger. Scroll motion plays once and caps each arriving group's stagger. Workbench changes enter by 8 px and Growth price changes by 9 px. Comparison and FAQ use the shared 360 ms height animation with native details and summary. Same controls work with reduced motion, and the evidence remains in the document without JavaScript.

## Study and routes

The December 2026 US wire-free robotic mower baseline includes 225 measured answers. Mention rates represent answer-body mentions. The citation table counts attributable domains across Google AI Mode, ChatGPT, and Gemini. The English rewrite is an editorial example using the study's measured facts. The re-test tab shows the baseline and the absence of a follow-up measurement. Growth uses the existing monthly and 90-day signup intents. Team routes to the existing support mailbox for access requests.
