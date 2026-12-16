# Outcome: Stripe P2: webhook zmienia status zamówienia (PAID / CANCELLED), idempotencja, mail po płatności i strona podziękowania czekająca na płatność

Issue: #73

## Summary

Delivered: a signed Stripe webhook at `/api/webhooks/stripe` (R1, R11) turns a paid order PAID and cancels an order whose latest session expired, returning stock (R2-R5, R12). Repeated events change nothing, because `ProcessedStripeEvent` is written together with the status change (R6). Skipped events answer 200 with a log, and R8 is reported to Sentry (R7-R9). Unexpected errors answer 500 so Stripe retries (R10). The confirmation email is sent only after PAID (R13, R14), and placing an order sends none. The thank-you page shows "Potwierdzamy płatność…" for PENDING orders, refreshes for 30 s, then shows the email message (R15-R18). CI e2e runs `stripe listen`, and the checkout e2e tests expect "Opłacone" (R19, R20; this is not run in this build). ARCHITECTURE and README describe the real flow (R21, R22).
Not delivered: none
Spec drift: none
Next: the test verdict is SKIP in facts, so run the unit, integration and e2e suites. The CI e2e Stripe CLI install and `stripe listen --print-secret` (T8) are assumed and unverified until CI runs. One minor final-review finding stands: the heading "## 9. Checkout i płatności (faza 1 vs faza 2)" at ARCHITECTURE.md:1786 still frames the section as phase 1 vs phase 2. T5 has no red run, and its tests were judged by reading only.

## Tasks

- T1 - Add ProcessedStripeEvent table: done a766849
- T2 - Webhook marks a paid order PAID and sends the email: done 48ee927
- T3 - Webhook cancels an order whose latest session expired: done 9b4c0de
- T4 - Webhook skips events that change nothing: done 2496772
- T5 - Webhook answers 500 on errors so Stripe retries: done 0bb9bdf
- T6 - Stop sending the confirmation email on order placement: done d0b7455
- T7 - Thank-you page waits for the payment confirmation: done 9557ccc
- T8 - Run e2e paid orders through the Stripe webhook: done 4a21b39
- T9 - Document the webhook payment flow: done c434c6d

## Notes

### T1

- decision | migration directory name and timestamp (task fixes only the position after 20261211120000) | 20261214120000_add_processed_stripe_event, the build date
- decision | key field name of the model (task says only "the Stripe event id as its unique key") | stripeEventId as @id, column stripe_event_id, so the id is the primary key and unique
- decision | table name (Contracts: "Table `ProcessedStripeEvent`"; other tables are snake_case via @@map) | kept the exact name ProcessedStripeEvent with no @@map, as the Contracts shape says; the migration creates "ProcessedStripeEvent"

### T2

- decision | how a repeated (also concurrent) delivery is detected | the ProcessedStripeEvent row is inserted first in the transaction with createMany skipDuplicates (ON CONFLICT DO NOTHING): a concurrent second insert of the same id waits for the first commit and returns count 0, so the event is ignored without an error; changeStatus runs after it, and an ORDER_INVALID_STATUS_TRANSITION from it rolls the row back (R6)
- decision | where after() is called | in the route, on the service outcome `{ kind: "paid", orderNumber }`; the service never touches the request scope
- decision | missing STRIPE_WEBHOOK_SECRET (T5's R11) before T5 | verifyStripeEvent throws a plain Error (framework 500), never 400; T5 adds the log, reportError and explicit 500
- decision | events T2 does not handle (unpaid, other types, unknown order, no client_reference_id, order no longer PENDING) | answered 200 as `ignored` with no log yet; T4 adds the logs and the R8 report

### T3

- decision | how the expiry stays consistent with a racing payment, a "Zapłać ponownie" session save and a repeated delivery | the expiry transaction first locks the order row (`lockOrder`, raw `SELECT ... FOR UPDATE`), then checks PENDING and the latest session id, then inserts the ProcessedStripeEvent row, then calls changeStatus(CANCELLED, { tx }); the payment's guarded updateMany and saveCheckoutSessionId wait on that lock, so status, session id and the row cannot change between the check and the write
- decision | expiry of the latest session for an order that is already PAID (paid through an older session, D1) | ignored without a row: PAID -> CANCELLED is an allowed admin transition, so the service checks `status === "PENDING"` itself before changeStatus; T4 adds the R7.1 log there
- decision | outcome of a cancelled order | new `{ kind: "cancelled", orderNumber }` outcome; the route schedules after() only for `paid`, so no email (R14.1)
- decision | R5 (cancel on the Stripe page) | nothing to build: Stripe sends no event for it, the order waits for checkout.session.expired; the integration test shows an older session's expiry leaves the order PENDING with stock reserved

### T4

- decision | `client_reference_id` that is not a uuid (R9.2) | treated as "order not in this database": logged, 200; checked by a uuid regex in `handleStripeEvent` before any query, since `lockOrder`'s `::uuid` cast would otherwise throw (500)
- decision | where the R8 report is made | `markOrderPaid` turns the `ORDER_INVALID_STATUS_TRANSITION` of `changeStatus` into a local `OrderNotPendingError` (rolling back the ProcessedStripeEvent row), and the outer catch logs and calls `reportError(..., { source: "stripe-webhook" })` outside the transaction; a paid event for a non-PENDING order therefore reports on every delivery (no row remembers it), and a repeated delivery of an already processed event stays silent (the row insert returns false first)
- decision | route.ts | unchanged: the outcome stays `ignored` for every skip, so the route needs no edit

### T5

- decision | where R10/R11 are handled | one try/catch around the whole route body: any throw (including verifyStripeEvent's missing-secret Error) is logged with console.error, reported through reportError (tag source: stripe-webhook) and answered 500; the service is unchanged
- Minor | - | No red run: the red log docs/\_specs/2026-12-14-13-24-55_stripe-webhook/work/blocked/T5.md.red.log does not exist; both tests judged by reading: without the new try/catch in route.ts, POST rejects (the mocked $transaction failure, and the "STRIPE_WEBHOOK_SECRET" throw of verifyStripeEvent) instead of returning 500, so each test fails on its `response.status` step

### T6

- decision | email test cases after R13.3 | kept guest, logged-in and Stripe-failure paths, each asserting `after()` not called and no Resend request; dropped the Resend-500 case (nothing sends the mail any more).
- decision | `next/server` mock in place-order and invoice tests | removed it (and its comment): the action no longer imports `after`; the session and email tests keep the mock only to assert `after` is not called.

### T7

- decision | refresh/timeout order at exactly 30 s | the interval is cleared in the 30 s timeout, so the last refresh may fall at 30 s; the unit test asserts no refresh after expiry, not an exact count

### T8

- decision | How the CI e2e job gets the Stripe CLI | Downloads the latest stripe-cli `linux_x86_64` release asset with `gh release download` (GH_TOKEN from github.token) and installs it to /usr/local/bin; the task only assumes this is possible, not verified.
- decision | Where STRIPE_WEBHOOK_SECRET comes from in the e2e job | Removed the job-level `whsec_ci_placeholder`; the step "Stripe listen" writes the `stripe listen --print-secret` value to GITHUB_ENV (masked) before the build and start steps. The build and unit-integration jobs keep the placeholder.
- decision | Forward target of `stripe listen` | `http://localhost:3000/api/webhooks/stripe`, the baseURL port of playwright.config.ts; started in the background with setsid and logs to $RUNNER_TEMP/stripe-listen.log.
- decision | Wait for "Opłacone" in placeGuestOrder | Waits up to 60 s on the thank-you page, after the URL wait; the T7 page refreshes for 30 s, so the 60 s covers the webhook delay on top of it.
- decision | Integration tests | Task says Tests: none and no DoD clause needs one; none written.

### T9

- decision | ARCHITECTURE.md and README.md were CRLF in the working tree while the index holds LF, so `prettier --check` failed on line endings alone | converted both files to LF; git sees the same content, `git ls-files --eol` shows i/lf w/lf
- decision | ADR-005 "superseded": no ADR number exists for the payment flow (docs/adr/20261214133202 covers only the 500 retry) | the status line reads "Superseded przez Stripe Checkout i webhook (§9.1–9.2, issue #73)"; the decision text is kept as history
- decision | §16 phase 3 bullet "Stripe Checkout Sessions + webhook" and the high-level table row "Stripe (real payments) | (Faza 3)" | bullet marked as built in issue #73; the table row and the phase split are unchanged
- decision | README CI value of STRIPE*WEBHOOK_SECRET | described as the `whsec*...`of`stripe listen --print-secret`at the start of the e2e job, as T8 sets it; ci.yml still holds`whsec_ci_placeholder` until T8 lands
- decision | §9.1 thank-you paragraph for PENDING orders | placed at the end of §9.1 (R15-R18); the webhook rules of R2-R11 sit in §9.2

### Close

- final review | Minor | ARCHITECTURE.md:1786 | The section heading "## 9. Checkout i płatności (faza 1 vs faza 2)" still frames the section as phase 1 vs phase 2, but its subsections were rewritten to "9.1. Przebieg płatności — Stripe Checkout" and "9.2. Webhook Stripe — zmiany statusu zamówienia", so no phase 1 / phase 2 split is left.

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

### P2 - Webhook and idempotency (built)

- Route Handler `app/api/webhooks/stripe/route.ts`, Node runtime; signature checked on the raw body with `STRIPE_WEBHOOK_SECRET`, a bad or missing signature gives 400.
- `checkout.session.completed` with `payment_status = paid` -> PAID; `checkout.session.expired` -> CANCELLED with stock returned, only when the expired session is the order's latest session; cancelling on the Stripe page changes nothing (Q3).
- Table `ProcessedStripeEvent`, written in the same transaction as the status change: a repeated event changes nothing; an order that is no longer PENDING and an unhandled event type give 200 without changes, with a log; an unexpected error goes to `reportError` and returns 500 so Stripe retries (Q8); rejected: always 200.
- The confirmation email is sent only after PAID, from the webhook handling; an order that expires gets no email (Q4); rejected: email right after placing the order.
- Thank-you page for PENDING: "Potwierdzamy płatność…" and a refresh every 2 seconds for at most 30 seconds; after that a message that the confirmation will come by email (Q10); rejected: thank-you page unchanged.
- E2E: `stripe listen` in the CI e2e job, both tests expect "Opłacone"; the admin no longer clicks "Opłacone" by hand.
- Webhook integration tests on the real database with signatures from `stripe.webhooks.generateTestHeaderString`: completed -> PAID and email, expired -> CANCELLED and stock returned, a repeated event -> one change, bad signature -> 400, expiry of an old session -> no change (Q14).
- ARCHITECTURE: §9.1 and §9.2 rewritten to the real flow (stock reservation, 30-minute session, completed and expired events, `ProcessedStripeEvent`), ADR-005 marked superseded, enum comment and §16 rows updated; README: webhook, `stripe listen` locally, Preview stays PENDING (Q15, Q17); rejected: README and `.env.example` only.
