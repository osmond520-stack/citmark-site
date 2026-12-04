# Post-checkout diagnosis details

The diagnosis checkout return links to `/dashboard/diagnosis-order/`. It
forwards `order_uuid` if the callback supplies one; otherwise the future
adapter can resolve the customer's recent paid diagnosis. The return
parameter does not prove payment. Normal mode does not accept or send
customer data until the API adapter is connected.

Preview URLs (sample details only):
- `/dashboard/diagnosis-order/?preview=intake`
- `/dashboard/diagnosis-order/?preview=intake&mock=fail`

In `assets/diagnosis-intake.js`, replace `liveApi` with the agreed adapter.
`load(uuidOrNull)` returns `null` or the authorized paid diagnosis's
`{order_uuid, brand_domain, intake_submitted}`. `save(payload)` returns
`{ok: true}` only after the backend has saved the following:

```json
{
  "order_uuid": "65c23b67-dd36-48f1-8c37-a4714bd8294b",
  "product_category": "Standing desks",
  "competitors": ["Example Desk"],
  "buyer_questions": ["Which desk works in a small room?"],
  "delivery": { "email": null, "notes": null }
}
```

The existing `/diagnosis/orders/{order_id}/profile` contract is different:
it gates queue entry on brand identity, category, selling points and
competitors. It does not accept the requested buyer questions or delivery
fields. Connect the new adapter only when the four-field write and the
domain-based start for skipped intake are both supported.
