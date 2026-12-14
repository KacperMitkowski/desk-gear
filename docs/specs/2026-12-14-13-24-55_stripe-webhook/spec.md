# Stripe P2 - Webhook and idempotency (Issue #73)

Phase P2 of issue #73 "Stripe: Checkout Sessions + webhook zamiast Fake PAID": Stripe events change the order status; P1 (Checkout Session, redirect and payment page) is built and merged (PR #83).

## Goal

After P1 a paid order stays PENDING ("Oczekuje na płatność"): nothing changes it to PAID or CANCELLED automatically, reserved stock stays until the admin acts, and the confirmation email is sent right after placing the order, before any payment. This affects customers (guests and logged-in) and the shop owner.

## Requirements

- R1: The webhook endpoint (Contracts) accepts a Stripe event only when its signature, checked on the raw request body with `STRIPE_WEBHOOK_SECRET`, is valid; a bad or missing signature gives 400.
- R2: `checkout.session.completed` with `payment_status = paid` changes the PENDING order to PAID, whichever of the order's Checkout Sessions it belongs to; the order is the one whose id equals the event's `client_reference_id`.
- R3: `checkout.session.expired` for the order's latest Checkout Session changes a PENDING order to CANCELLED and returns its reserved stock, as a cancellation does today.
- R4: `checkout.session.expired` for an older Checkout Session of the order changes nothing.
- R5: Cancelling on the Stripe page changes nothing.
- R6: A `ProcessedStripeEvent` row is written only together with a status change, both or neither; an event that changes nothing writes no row and leaves only a log; a repeated event changes nothing.
- R7: The webhook answers 200 without changes and writes a log.
  - R7.1: The order is no longer PENDING.
  - R7.2: The event type is not handled.
- R8: `checkout.session.completed` with `payment_status = paid` for an order that is no longer PENDING (e.g. cancelled by the admin, then paid through a still-open session) is, besides the log of R7, reported to Sentry through `reportError` with tag `source: stripe-webhook`, so a payment needing a manual refund is visible; the response is 200 without changes.
- R9: The webhook answers 200 without changes, writes a log only (no Sentry report) and writes no `ProcessedStripeEvent` row.
  - R9.1: The event has no `client_reference_id`.
  - R9.2: The event's order is not in this database.
  - R9.3: `checkout.session.completed` with a `payment_status` other than `paid`.
- R10: An unexpected error is reported through `reportError` and the webhook answers 500, so Stripe retries the event.
- R11: When `STRIPE_WEBHOOK_SECRET` is not configured, the webhook processes no event and answers 500, with a log and a `reportError` report of a configuration error.
- R12: The status history row written by the webhook has no author (the admin history shows "System") and a reason.
  - R12.1: PAID: reason "Stripe: płatność potwierdzona".
  - R12.2: CANCELLED: reason "Stripe: sesja płatności wygasła".
- R13: The order confirmation email is sent only once payment is confirmed.
  - R13.1: The webhook sends the email after the PAID status change is saved.
  - R13.2: The webhook answers 200 without waiting for the email.
  - R13.3: Placing an order sends no email. [CHANGED - was: the confirmation email is sent right after placing the order, before any payment]
- R14: No confirmation email is sent.
  - R14.1: An order whose Checkout Session expires.
  - R14.2: The admin's manual "Opłacone" (PENDING -> PAID).
- R15: For every PENDING order the thank-you page keeps all its current content and shows under the heading the message "Potwierdzamy płatność…" with a loading indicator. [CHANGED - was: the page shows no such message and never refreshes]
- R16: While the order is PENDING the thank-you page refreshes every 2 seconds for at most 30 seconds from opening.
- R17: After 30 seconds the message of R15 is replaced by "Płatność jest jeszcze potwierdzana. Gdy ją otrzymamy, wyślemy potwierdzenie zamówienia na Twój adres e-mail.".
- R18: The thank-you page's status row shows "Oczekuje na płatność" while the order is PENDING; once the status changes the page shows the new status (e.g. "Opłacone") and the message of R15 and R17 disappears.
- R19: The e2e tests run the paid order through the webhook.
  - R19.1: The CI e2e job forwards Stripe events to the webhook with `stripe listen`.
  - R19.2: Both checkout e2e tests expect "Opłacone". [CHANGED - was: both checkout tests expect "Oczekuje na płatność"]
  - R19.3: In "admin processes order" the admin no longer clicks "Opłacone" by hand. [CHANGED - was: in "admin processes order" the admin first clicks "Opłacone" by hand]
- R20: The header comment of the "admin processes order" e2e test states what the test checks after this change. [CHANGED - was: "historia ma trzy wpisy z e-mailem admina", contradicting the assertion of four entries]
- R21: ARCHITECTURE describes the real payment flow (stock reservation, 30-minute session, completed and expired events, `ProcessedStripeEvent`).
  - R21.1: §9.1 rewritten [CHANGED - was: "Fake PAID"].
  - R21.2: §9.2 rewritten [CHANGED - was: stock decrement on completed, `payment_intent.payment_failed`].
  - R21.3: ADR-005 marked superseded.
  - R21.4: The OrderStatus enum comment updated [CHANGED - was: "PAID // faza 1: ustawiane od razu po submit (fake)"].
  - R21.5: The §16 rows of phase 2 and phase 3 updated [CHANGED - was: phase 2 "Fake PAID"].
- R22: README "Płatności (Stripe)" describes:
  - R22.1: The webhook.
  - R22.2: `stripe listen` locally [CHANGED - was: "używany od kolejnej fazy"].
  - R22.3: That on Preview orders stay PENDING because the webhook endpoint is registered only for the production domain.

## Out of scope

- The admin status actions: from PENDING the admin can still mark "Opłacone" or cancel, unchanged (R14.2).
- A webhook endpoint for Preview deployments (R22.3).
- Displaying the reason of R12 on any page: it stays only in the database; the admin and account status histories are unchanged (D12).

## Must not change

- The admin status actions (from PENDING "Opłacone" or cancel).
- The payment page and "Zapłać ponownie".
- Order placement: PENDING order, stock reserved, cart deleted, Checkout Session, redirect.
- The access rules of the thank-you and payment pages.

## Decisions

- D1: R2 counts a completed paid session whichever of the order's sessions it is; only R3 checks the latest session. Rejected: `completed` counts only for the latest session.
- D2: R10 answers 500 so Stripe retries. Rejected: always 200.
- D3: R8 also reports to Sentry. Rejected: log only.
- D4: R9.1 and R9.2 log only, because Production, Preview, local and CI share one Stripe test account and get each other's events. Rejected: also report to Sentry.
- D5: R11 answers 500 with a report. Rejected: 400 with a log only.
- D6: R12 writes a reason. Rejected: empty reason.
- D7: R13 sends the email after the answer is ready, without waiting. Rejected: wait for the email.
- D8: The manual "Opłacone" sends no email (R14.2). Rejected: manual PAID also sends the email.
- D9: R15-R18 apply to every PENDING order and keep the status row. Rejected: refresh only after returning from Stripe with a URL flag; a message instead of the status row.
- D10: R9.3 logs only. Rejected: also report to Sentry.
- D11: R6 writes a row only together with a status change. Rejected: write a row for every correctly signed event of a known order.
- D12: No page displays the reason of R12. Rejected: the admin order details history also shows the reason.

## Contracts

- Endpoint `/api/webhooks/stripe`, handled events `checkout.session.completed` and `checkout.session.expired`; responses 200 (R2-R9), 400 (R1), 500 (R10, R11).
- Table `ProcessedStripeEvent`: the Stripe event id.
- Configuration key `STRIPE_WEBHOOK_SECRET`, read by the webhook (R1, R11).

## Constraints

- The webhook runs in the Node runtime.
- Assumed, not verified: all environments (Production, Preview, local, CI) use one Stripe test account.
- Assumed, not verified: Stripe CLI can be installed in the CI e2e job and run `stripe listen` with `STRIPE_SECRET_KEY` (`--api-key`); `stripe listen --print-secret` gives the `whsec_...` that replaces the placeholder `STRIPE_WEBHOOK_SECRET` in the e2e job.
- Assumed, not verified: `after()` works in a Route Handler as in a Server Action.
- Assumed, not verified: with card-only payment `checkout.session.completed` arrives with `payment_status = paid`.

## Tests

The webhook Route Handler is the seam: integration tests on the real database with signatures from `stripe.webhooks.generateTestHeaderString` cover completed -> PAID and email, expired -> CANCELLED and stock returned, a repeated event -> one change, bad signature -> 400, expiry of an old session -> no change. Today no test calls a route handler; integration tests import pages and actions and call them directly, with the MSW server (`onUnhandledRequest: "error"`) and Stripe env set per test file (`process.env.STRIPE_WEBHOOK_SECRET = "whsec_msw"`). The e2e layer covers R19.

## Code

- app/api/webhooks/stripe/route.ts | does not exist; the only route handler under `app/api/` is `app/api/auth/[...nextauth]/route.ts` | R1, R2, R3, R4, R6, R7, R8, R9, R10, R11
- proxy.ts:8-10 | matcher only `/admin/:path*` and `/account/:path*`, so `/api/webhooks/stripe` is not intercepted | R1
- env.ts:26-27, 81-94 | `STRIPE_WEBHOOK_SECRET` validated only here (optional pair with `STRIPE_SECRET_KEY`, required in production outside Preview), read nowhere in app code | R1, R11
- lib/stripe/stripe-client.ts | `getStripeClient()`, lazy, throws when `STRIPE_SECRET_KEY` is missing | R1
- features/orders/services/order.service.ts:48-58 | `changeStatus(orderId, toStatus, { changedById?, reason?, tx? })`, returns stock on CANCELLED | R2, R3, R12
- features/orders/types.ts:6-10 | options of `changeStatus` | R12
- features/orders/repositories/order.repository.ts:17-20, 207, 277 | no finder by id beyond `findOrderStatus(tx, orderId)` (status only), none by `stripeCheckoutSessionId` or `client_reference_id` | R2, R3, R4
- features/orders/repositories/order.repository.ts:197-203 | `saveCheckoutSessionId` updates only a PENDING order, returns false otherwise | R3, R4
- prisma/schema.prisma:263 | `OrderStatusChange.reason String?` | R12
- prisma/migrations/20261211120000_add_order_stripe_checkout_session_id | latest migration | R6
- features/admin/components/admin-order-status-history.tsx:30 | shows "System" for a row without author, key `admin.orders.details.statusHistory.system` | R12
- features/orders/actions/place-order.action.ts:60 | `after(() => sendOrderConfirmation(orderNumber))`, the only caller | R13
- features/orders/services/order-confirmation.service.ts:13 | `sendOrderConfirmation(orderNumber)` never throws: logs and reports its own errors | R13
- features/admin/actions/change-order-status.action.ts:24-38 | admin status action, sends no email | R14
- app/checkout/[orderNumber]/thank-you/page.tsx | async Server Component without refresh or client child; h1 "Dziękujemy za zamówienie", order number, status, email, shipping address, invoice entry, items, summary, link "Kontynuuj zakupy" | R15, R16, R17, R18
- i18n/pl/checkout/checkout.json:52-56 | thank-you page texts | R15, R17
- i18n/pl/orders/orders.json:2-9 | `orders.statuses.*`, PENDING "Oczekuje na płatność", PAID "Opłacone" | R18
- .github/workflows/ci.yml:96-145 | e2e job; lines 124-125 `STRIPE_SECRET_KEY` from the GitHub secret `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET: whsec_ci_placeholder` | R19
- tests/e2e/checkout.spec.ts:18-22, 52 | expect "Oczekuje na płatność" | R19
- tests/e2e/admin-orders.spec.ts:36-40 | expect "Oczekuje na płatność", then click "Opłacone" | R19
- tests/e2e/admin-orders.spec.ts:9-11 | header comment "historia ma trzy wpisy z e-mailem admina", while lines 56-57 assert four entries (`toHaveCount(4)`) | R20
- tests/e2e/helpers/guest-checkout.ts | payment flow `placeGuestOrder` | R19
- tests/setup.integration.ts | MSW server with `onUnhandledRequest: "error"` | R1, R2, R3, R4, R6, R13
- ARCHITECTURE.md:1788 | §9.1, still "Fake PAID" | R21
- ARCHITECTURE.md:1812 | §9.2, stock decrement on completed, `payment_intent.payment_failed` | R21
- ARCHITECTURE.md:759-766 | OrderStatus enum comment "PAID // faza 1: ustawiane od razu po submit (fake)" | R21
- ARCHITECTURE.md:3074, 3087 | §16 rows: phase 2 "Fake PAID", phase 3 | R21
- ARCHITECTURE.md:3153 | ADR-005 | R21
- README.md:154-161 | "Płatności (Stripe)"; line 160 says `stripe listen` "używany od kolejnej fazy" | R22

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
