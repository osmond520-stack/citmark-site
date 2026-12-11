# Conversion funnel events

`assets/funnel-tracker.js` records six steps from pricing through a credit redemption. This change adds the module, this note, and a Node test. It does not edit any existing page, so nothing on the site calls it yet.

## Events

| Event | When a later page should call it |
| --- | --- |
| `view_pricing` | The pricing page finishes loading. |
| `click_checkout` | A person starts checkout for a plan. |
| `payment_completed` | Checkout returns a paid order. |
| `open_report` | The buyer opens the diagnosis report. |
| `generate_share_link` | The buyer creates a share link. |
| `redeem_voucher` | The buyer applies the $29 credit to a Growth plan. |

Any other name is ignored.

## Payload

The body is JSON. The only fields are `event`, `path`, `plan`, and `source`. Each string is capped at 120 characters.

The module drops an email address, a credit code, and any field whose name looks like mail, a voucher, a password, a secret, a token, or a phone number. Callers must not put those values in `path`, `plan`, or `source` either. A value that still looks like an email or a code is removed.

## Delivery and counting

`navigator.sendBeacon` is tried first. If it is missing, returns false, or throws, the module uses `fetch` with `keepalive`. If both fail, or the browser is offline, `track` returns `{ sent: false }` and does not throw.

The same event is sent at most once per browser session. The key lives in `sessionStorage`. If storage throws, an in-memory set is used for the life of the page.

## Call shape

```js
CitMarkFunnel.track("view_pricing", { path: "/pricing/", plan: "", source: "nav" });
```

`CitMarkFunnel.events` lists the six names. `CitMarkFunnel.create({ endpoint, storage, navigator, fetch })` builds an isolated tracker for tests.
