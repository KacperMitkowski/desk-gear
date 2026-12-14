# Outcome: Stripe P2: webhook zmienia status zamówienia (PAID / CANCELLED), idempotencja, mail po płatności i strona podziękowania czekająca na płatność

Issue: #73

## Tasks

- T1 - Add ProcessedStripeEvent table: done a766849
- T2 - Webhook marks a paid order PAID and sends the email: todo
- T3 - Webhook cancels an order whose latest session expired: todo
- T4 - Webhook skips events that change nothing: todo
- T5 - Webhook answers 500 on errors so Stripe retries: todo
- T6 - Stop sending the confirmation email on order placement: todo
- T7 - Thank-you page waits for the payment confirmation: done
- T8 - Run e2e paid orders through the Stripe webhook: todo
- T9 - Document the webhook payment flow: coder

## Notes

### T1

- decision | migration directory name and timestamp (task fixes only the position after 20261211120000) | 20261214120000_add_processed_stripe_event, the build date
- decision | key field name of the model (task says only "the Stripe event id as its unique key") | stripeEventId as @id, column stripe_event_id, so the id is the primary key and unique
- decision | table name (Contracts: "Table `ProcessedStripeEvent`"; other tables are snake_case via @@map) | kept the exact name ProcessedStripeEvent with no @@map, as the Contracts shape says; the migration creates "ProcessedStripeEvent"

### T7

- decision | refresh/timeout order at exactly 30 s | the interval is cleared in the 30 s timeout, so the last refresh may fall at 30 s; the unit test asserts no refresh after expiry, not an exact count

## Phases

Shared by the phases:

- Stock is reserved when the PENDING order is placed and returned on CANCELLED (Q1); rejected: decrement only after PAID, because two customers could pay for the last item.
- The cart is deleted when the order is placed; payment is retried on the same PENDING order with "Zapłać ponownie" creating a new Checkout Session (Q2); rejected: keep the cart until PAID.
- Own Stripe account in test mode; `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` an optional pair in `env.ts`, required in production, set by hand in Vercel for Production and Preview; locally `stripe listen --forward-to localhost:3000/api/webhooks/stripe` (Q5); rejected: Vercel Marketplace first.
- `Order.stripeCheckoutSessionId` holds the latest session; the session carries `client_reference_id` = order id (Q6); rejected: lookup by `client_reference_id` only.
- Stripe page: one line per item (product name with variant, unit gross price in grosze, quantity), PLN, `customer_email`, card only, no 0.00 zł shipping line (Q7); rejected: one line with the total.
- Admin panel unchanged: from PENDING the admin can mark "Opłacone" or cancel; a later Stripe event for an order that is no longer PENDING is skipped (Q9); rejected: PAID only by the webhook.
- E2E uses real Stripe in test mode with card 4242; GitHub secret `STRIPE_SECRET_KEY` (Q13); rejected: e2e posting a signed event itself.
- Integration tests mock the Stripe API with MSW on `api.stripe.com` (Q14); rejected: `vi.mock` of the Stripe client.
- Without `STRIPE_SECRET_KEY` placing an order creates no order and returns a server error with the error ID, reported to Sentry (Q16); rejected: a PENDING order with a "payments unavailable" page.
- Production and Preview use test keys; the webhook endpoint is registered only for the production domain, so on Preview orders stay PENDING, described in README (Q17); rejected: a Preview endpoint with Protection Bypass for Automation.

### P1 - Checkout Session, redirect and payment page (built)

- `placeOrder` creates a PENDING order (stock reserved, cart deleted, one history row); Fake PAID removed.
- Checkout Session: items in grosze, PLN, card only, `customer_email`, expiry 30 minutes, `client_reference_id`, `stripeCheckoutSessionId` saved, `success_url` = thank-you page, `cancel_url` = `/checkout/<number>/payment` (Q3: 30 minutes; rejected: 24 hours).
- The checkout form redirects to the Stripe page; the button stays disabled until the redirect.
- The confirmation email is still sent through `after()` right after placing the order (moves to PAID in P2).
- Without `STRIPE_SECRET_KEY`: server error (Q16).
- Session creation failure: reported to Sentry, redirect to the payment page with "Zapłać ponownie" (Q12); rejected: cancel the order at once.
- Page `/checkout/<number>/payment` with thank-you access: PENDING with "Zapłać ponownie", PAID redirects to thank-you, CANCELLED with text and a link to the shop (Q11); rejected: retry button on the thank-you page.
- Integration tests of order placement change to PENDING; Stripe API through MSW.
- E2E: both tests go through the Stripe page with card 4242 and end on the thank-you page with "Oczekuje na płatność"; in "admin processes order" the admin first clicks "Opłacone" by hand.
- `env.ts`, `.env.example`, README: Stripe keys; GitHub secret `STRIPE_SECRET_KEY`.
- Accepted state after P1: nothing changes the status to PAID or CANCELLED automatically; orders keep reserved stock until the admin acts; test keys only.

### P2 - Webhook and idempotency

- Route Handler `app/api/webhooks/stripe/route.ts`, Node runtime; signature checked on the raw body with `STRIPE_WEBHOOK_SECRET`, a bad or missing signature gives 400.
- `checkout.session.completed` with `payment_status = paid` -> PAID; `checkout.session.expired` -> CANCELLED with stock returned, only when the expired session is the order's latest session; cancelling on the Stripe page changes nothing (Q3).
- Table `ProcessedStripeEvent`, written in the same transaction as the status change: a repeated event changes nothing; an order that is no longer PENDING and an unhandled event type give 200 without changes, with a log; an unexpected error goes to `reportError` and returns 500 so Stripe retries (Q8); rejected: always 200.
- The confirmation email is sent only after PAID, from the webhook handling; an order that expires gets no email (Q4); rejected: email right after placing the order.
- Thank-you page for PENDING: "Potwierdzamy płatność…" and a refresh every 2 seconds for at most 30 seconds; after that a message that the confirmation will come by email (Q10); rejected: thank-you page unchanged.
- E2E: `stripe listen` in the CI e2e job, both tests expect "Opłacone"; the admin no longer clicks "Opłacone" by hand.
- Webhook integration tests on the real database with signatures from `stripe.webhooks.generateTestHeaderString`: completed -> PAID and email, expired -> CANCELLED and stock returned, a repeated event -> one change, bad signature -> 400, expiry of an old session -> no change (Q14).
- ARCHITECTURE: §9.1 and §9.2 rewritten to the real flow (stock reservation, 30-minute session, completed and expired events, `ProcessedStripeEvent`), ADR-005 marked superseded, enum comment and §16 rows updated; README: webhook, `stripe listen` locally, Preview stays PENDING (Q15, Q17); rejected: README and `.env.example` only.
