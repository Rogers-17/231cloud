# WinAggregator ("Winlib") integration notes

> Source: WinAggregator merchant documentation (signed-in page), pasted by Rogers on 2026-12-17. This is our working summary: re-read the live docs before implementing, and record any change here with a date. **The adapter is built from these docs only; don't invent anything they don't say.** Open questions are in §9.

## 1. Basics

| Item | Value |
|---|---|
| Base URL | `https://winaggregator.com/api/v1` |
| Auth | `Authorization: Bearer <key>` |
| Keys | `wk_test_…` (test mode, separate balances) · `wk_live_…` (after business documents are approved) |
| Money | integer **minor units** (`1000` = 10.00); currency `LRD` or `USD` |
| Idempotency | `Idempotency-Key` header on every POST; same key + same body = charged once; same key + different body = `409` |
| Our env vars | `WINAGGREGATOR_API_KEY`, `WINAGGREGATOR_WEBHOOK_SECRET`, `WINAGGREGATOR_BASE_URL` (their docs call them `WINLIB_*`) |

The keys live on the server only. A leaked key can **take payments and send money out**, so it goes in Secrets Manager and is never logged.

## 2. Collect a payment (mobile money)

`POST /{provider}/payments` with `provider` = `mtn` (shown in the docs). The docs have an Orange Money tab; **the Orange path wasn't in the pasted text: confirm it before coding**.

```json
{ "amount": 1000, "currency": "LRD", "phone": "231881234567", "external_id": "order-1042" }
```

- `phone`: Liberian number in local, `231…` or `+231…` format. We send E.164 without `+` (`231…`).
- `external_id`: our order reference. **Use the payment attempt ID**, because a failed payment must be retried with a new `external_id`.
- Response `202` (accepted, **not paid**): `{ id: "pay_…", provider, amount, currency, external_id, status: "queued" }`. Store `id` as `payments.provider_txn_id`.

## 3. Payment status

`GET /{provider}/payments/{id}` (same key and provider as the creation).

| Status | Meaning | Our action |
|---|---|---|
| `queued`, `submitting`, `pending` | in progress (customer may not have approved) | keep waiting; poll with backoff |
| `requires_action` | cards only | not used (we don't take cards, §6) |
| `succeeded` | money arrived | mark paid **once**, fulfil |
| `failed` | declined, no funds, timed out | show "No money was taken", allow retry with a new attempt |
| `unknown` | result not confirmed yet | **never charge again**; keep checking the same id; alert after a threshold |

## 4. Webhooks

- Register `https://app.<domain>/api/v1/webhooks/winaggregator` on their Webhooks page; save the signing secret.
- Headers: `X-Winlib-Timestamp`, `X-Winlib-Signature`, `X-Winlib-Delivery`.
- **Signature:** `hex(HMAC-SHA256(secret, timestamp + "." + rawBody))`, compared in constant time. Reject if the timestamp is more than **300 s** from now.
- Events: `collection.succeeded`, `collection.failed`, `payout.succeeded`, `payout.failed`, `refund.succeeded`, `refund.failed`.
- Body (main fields): `{ id, event, environment, provider, amount, currency, status }`. **No `external_id` in the shown fields**: we match on `id`.
- Retries: up to **8** times until we answer 2xx. Deduplicate on `X-Winlib-Delivery` (unique in `payment_events.provider_event_id`).
- Our handler: verify → store the event → answer 200 quickly → the worker confirms with `GET /payments/{id}` → checks amount, currency, environment (`test` vs `live` must match our mode) → marks paid in one transaction.

## 5. Errors

Body `{ "error": { "message": "…" } }`.

| HTTP | Meaning | Adapter behaviour |
|---|---|---|
| 400 | bad request | bug on our side: log, fail the attempt, alert |
| 401 | key not recognised | config error: alert, stop retrying |
| 403 | key not allowed (live needs approved documents) | config error: alert |
| 404 | payment not found (wrong id, key or provider) | check mode/provider; alert |
| 409 | idempotency key reused with a different body | bug: alert, never auto-retry with a new key |
| 422 | valid but impossible | fail the attempt with the message |
| 429 | rate limited | wait `Retry-After`, retry |
| 500–503 | their side | retry with the **same** Idempotency-Key (safe) |

Their dashboard has **Request logs**: quote the request ID to support.

## 6. Other capabilities (not in MVP unless decided)

- **Payouts** `POST /{provider}/payouts`, balances `GET /{provider}/balances`. API payouts go out **immediately, with no admin approval**. **We don't call payouts from the app at MVP:** refunds are done by an admin in the WinAggregator dashboard (which has approval), then recorded in our ledger. This limits the damage if a key leaks (D-23).
- **Cards** `POST /stripe/payments`: **USD only**. Our customer prices are LRD-only (X-02), so cards are out of scope unless Rogers decides otherwise (D-24).
- **SMS** `POST /sms` (`destination`, `message` ≤ 160 chars; test key = simulated; live = real, max 5/min). A candidate for phone OTP sign-in and renewal reminders later (D-12).

## 7. Going-live checklist (theirs, plus ours)

1. Business documents approved (needs the legal entity, D-14).
2. In test mode: a successful payment, a failed one, a retry, a duplicate webhook, a forged webhook (rejected), an `unknown` status.
3. Webhook on public HTTPS, signature checked.
4. Orders fulfilled exactly once.
5. Live key + live webhook in production secrets; **first live payment only with Rogers' approval**.

## 8. How this maps to our design

- `packages/providers/payments/winaggregator.ts` implements `PaymentProvider`: `initiate()` → POST payments, `getStatus()` → GET, `verifyWebhook()` → HMAC + timestamp. A mock adapter uses the same statuses for tests and the alpha.
- `payments.network` = `mtn` | `orange`. The customer picks the network at checkout (we don't guess it from the number prefix).
- Polling job (pg-boss): checks open payments at 5 s, 10 s, 20 s… up to 15 min, then every 10 min up to 24 h, while webhooks do the fast path. A late `succeeded` is always honoured.
- Amounts: our `bigint` minor units go straight into `amount`; LRD has 2 decimals on both sides.

## 9. Open questions for WinAggregator

1. The Orange Money endpoint path and any Orange-specific fields or statuses.
2. Fees per network, and who pays them (us or the customer).
3. Settlement: when and how collected money reaches our bank or mobile money account; is there a settlement report or API for reconciliation?
4. Refunds: is there a refund API (the `refund.*` events suggest one)? Partial refunds?
5. How long can a collection stay `pending` before it fails? What's the customer's prompt timeout?
6. Can API keys be **scoped** (e.g. a key that can collect but not pay out)? IP allow-listing?
7. Rate limits for collections (SMS says 5/min live).
8. Amount limits per transaction and per day, by network.
9. Is `external_id` unique per account (would a retry with the same id be refused)?
10. Is the webhook payload stable, and does it include `external_id`?
