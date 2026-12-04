# Diagnosis report: buyer and read-only views

The delivery entry point is `/diagnosis/report/?report=<report-id>`. Public
links use `/diagnosis/report/?share=<opaque-token>`. The presence of `share`
(even if empty or invalid) always takes the read-only path. `lang=en` and
`lang=zh` work on either path. `/results/` remains the existing sample redirect.

The page reuses the rev3 reader for the summary, audio briefing, competitors,
citations, fixes and test records. Voucher and sharing controls are built only
after an authorized buyer response. Private values are not part of the reader.

Preview at `/diagnosis/report/?preview=report&lang=en`. It uses fictional data,
a non-redeemable code and a demo link stored in the same browser profile. Open
the link in another tab to test guest mode and revoke it from the buyer tab.
Preview does not use or change real orders, vouchers or links.

## Backend handoff

Replace `liveApi` in `assets/diagnosis-report-mode.js` with the agreed service.
Normal requests deny access until it is connected.

| Adapter method | Success result |
| --- | --- |
| `getBuyer(reportId)` | `{mode: "buyer", id, report, voucherCode, shareToken}` |
| `getShared(token)` | `{mode: "guest", report}` |
| `createShare(reportId)` | `{ok: true, token}` |
| `revokeShare(reportId, token)` | `{ok: true}` |

`report` uses the rev3 report-builder format. `voucherCode` and `shareToken`
are optional buyer-only values. `token` is opaque, URL-safe (letters, digits,
hyphens, underscores), 16–256 characters. Reads return `null` for unavailable
reports; mutations return `{ok: false}` or reject if not applied.

The service must authenticate the buyer and verify ownership before buyer
reads and mutations. A guest response must omit the voucher, delivery address,
owner metadata and management actions; it must resolve only an active token
and return no report data after revocation. Keep private responses out of
shared caches, and apply the same access boundary to guest audio URLs. A
recipient may retain a copy they already read; revocation blocks further
access to the link. Verify sharing across separate browsers after integration.
