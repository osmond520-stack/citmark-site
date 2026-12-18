# Engine Pool UI Evidence

## Local buyer-flow replay

1. Open the Dashboard in the local browser with a simulated signed-in Growth workspace.
2. Open Run Snapshot, leave the five standard engines selected, and select Grok. Scroll to the bottom and verify Start Snapshot is visible and enabled at all three mobile sizes.
3. Submit the fixture. The progress view shows 15 standard answers and 3 Grok failures. The run ends in a partial Overview. The support widget returns when the failure view closes.
4. [320 × 568](failure-320x568.png) · [360 × 800](failure-360x800.png) · [390 × 844](failure-390x844.png).

The screenshots were captured using local simulated responses. The original fixture used a provisional Bing key. The final frontend sends the backend's canonical `bing_aimode` key. This replay does not establish live authentication, execution, or ledger behavior.

## BE1 live acceptance

Use the designated team `5898fef8` and the established live session. Verify the team and opening balance, walk Login → Run Snapshot → Overview, and attach the live evidence and ledger readback to the PR. Record the run ID, engine, and round for any Bing or Grok row anomaly so the release team can reconcile the worker first.

## History isolation

Use engine data returned with each snapshot to distinguish known pools. A snapshot whose pool cannot be identified remains readable without a trend or before-and-after comparison. The backend owns the cutover and persists it in the epochs table.
