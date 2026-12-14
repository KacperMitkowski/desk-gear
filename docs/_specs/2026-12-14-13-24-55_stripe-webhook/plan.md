Invoke the viber:spec-implementor skill to implement this plan.

# Stripe P2: webhook zmienia status zamówienia (PAID / CANCELLED), idempotencja, mail po płatności i strona podziękowania czekająca na płatność

Spec: docs/\_specs/2026-12-14-13-24-55_stripe-webhook/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #73
ADR: .temp/viber/2026-12-14-13-24-55_stripe-webhook/adr/20261214133202-stripe-webhook-retry-on-error.md

## Order

- Wave 1: T1, T7, T9
- Wave 2: T2
- Wave 3: T3, T8
- Wave 4: T4
- Wave 5: T5
- Wave 6: T6

## Tasks

### T1 - Add ProcessedStripeEvent table

Delivers: The database holds a `ProcessedStripeEvent` table keyed by the Stripe event id, ready for the webhook to record processed events.
Covers: R6
Files: prisma/schema.prisma
Blocked-by: none
TDD: none (shape)
Tests: none
Seam: none
Model: haiku
DoD:

- `prisma/schema.prisma` has the model `ProcessedStripeEvent` with the Stripe event id as its unique key and a processed-at time (Contracts).
- A new migration directory under `prisma/migrations`, after `20261211120000_add_order_stripe_checkout_session_id`, creates its table; the coder reports its path in `FILES:`.
  Verify: npx prisma validate => The schema is valid

### T2 - Webhook marks a paid order PAID and sends the email

Delivers: A correctly signed `checkout.session.completed` with `payment_status = paid` turns the PENDING order PAID and the customer then gets the confirmation email; a bad signature is refused.
Covers: R1, R2, R6, R12, R13, D1, D6, D7, D11
Files: +app/api/webhooks/stripe/route.ts, +features/orders/services/stripe-webhook.service.ts, features/orders/repositories/order.repository.ts, +tests/integration/stripe-webhook.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: POST of app/api/webhooks/stripe/route.ts | tests/integration/stripe-webhook.integration.test.ts
Hard: concurrency: a repeated delivery of one event may race, and the status change and its `ProcessedStripeEvent` row must commit together or not at all; the signature check is security code on the raw body.
Model: opus
DoD:

- R1: a request whose `stripe-signature` header is missing or does not match the raw body under `STRIPE_WEBHOOK_SECRET` answers 400 and changes nothing; the route runs in the Node runtime (Constraints).
- R2: a signed `checkout.session.completed` with `payment_status = paid` and `client_reference_id` of a PENDING order changes that order to PAID and answers 200, also when the session is not the order's latest one (D1).
- R6: the PAID change and one `ProcessedStripeEvent` row with the event id are written in one transaction; the same event sent again answers 200, changes nothing and writes no second row.
- R12.1: the PAID history row has no author and the reason "Stripe: płatność potwierdzona" (the admin history shows "System" for it, met).
- R13.1: after the PAID change is saved the confirmation email of the order is sent through `sendOrderConfirmation`.
- R13.2: the email is scheduled with `after()`, so the 200 answer does not wait for it.
  Verify: npx vitest run --project=integration tests/integration/stripe-webhook.integration.test.ts => All tests pass

### T3 - Webhook cancels an order whose latest session expired

Delivers: When the order's latest Checkout Session expires the PENDING order becomes CANCELLED with its stock returned and no email; an older session's expiry or a cancel on the Stripe page leaves it PENDING.
Covers: R3, R4, R5, R12, R14, D1, D6, D8
Files: app/api/webhooks/stripe/route.ts, features/orders/services/stripe-webhook.service.ts, features/orders/repositories/order.repository.ts, tests/integration/stripe-webhook.integration.test.ts
Blocked-by: T2
TDD: required
Tests: integration
Seam: POST of app/api/webhooks/stripe/route.ts | tests/integration/stripe-webhook.integration.test.ts
Hard: concurrency: an expiry may race a paid completion or a repeated delivery for the same order, and the CANCELLED change, its stock return and the `ProcessedStripeEvent` row must commit together or not at all.
Model: opus
DoD:

- R3: a signed `checkout.session.expired` whose session id equals the order's `stripeCheckoutSessionId` changes the PENDING order to CANCELLED, returns its reserved stock and writes one `ProcessedStripeEvent` row in the same transaction; answers 200.
- R4: a signed `checkout.session.expired` for a session other than the order's latest changes nothing, writes no `ProcessedStripeEvent` row, logs and answers 200.
- R5: an order whose customer left the Stripe page without paying stays PENDING with its stock reserved until the expiry of its latest session.
- R12.2: the CANCELLED history row has no author and the reason "Stripe: sesja płatności wygasła".
- R14.1: the expiry sends no confirmation email.
- R14.2: the admin's manual "Opłacone" sends no confirmation email (met: the admin status action is unchanged).
  Verify: npx vitest run --project=integration tests/integration/stripe-webhook.integration.test.ts => All tests pass

### T4 - Webhook skips events that change nothing

Delivers: Events the shop cannot or must not apply are answered 200 with only a log, and a payment for an order no longer PENDING is reported to Sentry.
Covers: R7, R8, R9, D3, D4, D10
Files: app/api/webhooks/stripe/route.ts, features/orders/services/stripe-webhook.service.ts, tests/integration/stripe-webhook.integration.test.ts
Blocked-by: T3
TDD: required
Tests: integration
Seam: POST of app/api/webhooks/stripe/route.ts | tests/integration/stripe-webhook.integration.test.ts
Model: sonnet
DoD:

- R7.1: a handled event for an order that is no longer PENDING answers 200, changes nothing, writes no `ProcessedStripeEvent` row and logs.
- R7.2: a signed event of an unhandled type answers 200, changes nothing, writes no row and logs.
- R8: a paid `checkout.session.completed` for an order that is no longer PENDING is also reported through `reportError` with tag `source: stripe-webhook`.
- R9.1: an event without `client_reference_id` answers 200, changes nothing, writes no row, logs and reports nothing to Sentry.
- R9.2: an event whose `client_reference_id` names no order in the database answers 200, changes nothing, writes no row, logs and reports nothing to Sentry.
- R9.3: `checkout.session.completed` with a `payment_status` other than `paid` answers 200, changes nothing, writes no row, logs and reports nothing to Sentry.
  Verify: npx vitest run --project=integration tests/integration/stripe-webhook.integration.test.ts => All tests pass

### T5 - Webhook answers 500 on errors so Stripe retries

Delivers: An unexpected failure or a missing webhook secret makes the webhook answer 500 with a Sentry report, so Stripe retries the event.
Covers: R10, R11, D2, D5
Files: app/api/webhooks/stripe/route.ts, tests/integration/stripe-webhook.integration.test.ts
Blocked-by: T4
TDD: required
Tests: integration
Seam: POST of app/api/webhooks/stripe/route.ts | tests/integration/stripe-webhook.integration.test.ts
Model: sonnet
DoD:

- R10: an unexpected error while handling a signed event is reported through `reportError` and answers 500, leaving the order and `ProcessedStripeEvent` unchanged.
- R11: with `STRIPE_WEBHOOK_SECRET` not configured the webhook processes no event, logs, reports a configuration error through `reportError` and answers 500.
  Verify: npx vitest run --project=integration tests/integration/stripe-webhook.integration.test.ts => All tests pass

### T6 - Stop sending the confirmation email on order placement

Delivers: Placing an order sends no email; the confirmation comes only from the webhook once payment is confirmed.
Covers: R13
Files: features/orders/actions/place-order.action.ts, tests/integration/checkout-place-order-email.integration.test.ts, tests/integration/checkout-session.integration.test.ts, tests/integration/checkout-place-order.integration.test.ts, tests/integration/checkout-place-order-invoice.integration.test.ts, features/orders/CLAUDE.md
Blocked-by: T3
TDD: required
Tests: integration
Seam: placeOrderAction | tests/integration/checkout-place-order-email.integration.test.ts, tests/integration/checkout-session.integration.test.ts, tests/integration/checkout-place-order.integration.test.ts, tests/integration/checkout-place-order-invoice.integration.test.ts
Model: sonnet
DoD:

- R13.3: `placeOrderAction` schedules nothing with `after()` and sends no email, on success and when the Checkout Session creation fails; the order, cookies, Checkout Session and returned URL are unchanged.
- The placement tests no longer mock or describe the email of `placeOrderAction`: the email test asserts no email is sent, and the session test's title and `after()` assertion match R13.3.
- `features/orders/CLAUDE.md` describes that placing an order sends no email, the webhook with `ProcessedStripeEvent` sends it after PAID, and an expiry or the admin's manual PAID sends none (no test).
  Verify: npx vitest run --project=integration tests/integration/checkout-place-order-email.integration.test.ts tests/integration/checkout-session.integration.test.ts tests/integration/checkout-place-order.integration.test.ts tests/integration/checkout-place-order-invoice.integration.test.ts => All tests pass

### T7 - Thank-you page waits for the payment confirmation

Delivers: A PENDING order's thank-you page shows "Potwierdzamy płatność…" with a loading indicator and refreshes until the new status appears or 30 seconds pass, then says the confirmation will come by email.
Covers: R15, R16, R17, R18, D9
Files: app/checkout/[orderNumber]/thank-you/page.tsx, +features/orders/components/order-payment-pending.tsx, +features/orders/components/order-payment-pending.test.tsx, i18n/pl/checkout/checkout.json, tests/integration/checkout-thank-you.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: OrderPaymentPending, ThankYouPage | features/orders/components/order-payment-pending.test.tsx, tests/integration/checkout-thank-you.integration.test.ts
UI: accessibility, states
Model: sonnet
DoD:

- R15: for a PENDING order the thank-you page keeps all its current content and shows under the h1 "Potwierdzamy płatność…" with a loading indicator.
- R16: while shown, the message's component refreshes the page every 2 seconds and stops refreshing 30 seconds after opening.
- R17: after 30 seconds the message is replaced by "Płatność jest jeszcze potwierdzana. Gdy ją otrzymamy, wyślemy potwierdzenie zamówienia na Twój adres e-mail.".
- R18: the status row shows "Oczekuje na płatność" for a PENDING order; for a PAID order it shows "Opłacone" and neither message of R15 or R17 is rendered.
  Verify: npx vitest run features/orders/components/order-payment-pending.test.tsx tests/integration/checkout-thank-you.integration.test.ts => All tests pass

### T8 - Run e2e paid orders through the Stripe webhook

Delivers: In CI the e2e orders paid on Stripe reach "Opłacone" through the webhook, with no manual admin step.
Covers: R19, R20
Files: .github/workflows/ci.yml, tests/e2e/helpers/guest-checkout.ts, tests/e2e/checkout.spec.ts, tests/e2e/admin-orders.spec.ts
Blocked-by: T2, T7
TDD: none (no-runtime)
Tests: none
Seam: placeGuestOrder | tests/e2e/checkout.spec.ts, tests/e2e/admin-orders.spec.ts
Model: haiku
DoD:

- R19.1: the CI e2e job installs Stripe CLI, runs `stripe listen --forward-to` the app's `/api/webhooks/stripe` with `STRIPE_SECRET_KEY` as `--api-key` in the background, and sets the `stripe listen --print-secret` value as `STRIPE_WEBHOOK_SECRET` in place of `whsec_ci_placeholder` before build and start; the job's comment about the email and the placeholder states the new setup.
- R19.2: `placeGuestOrder` waits on the thank-you page for "Opłacone" before returning, and both checkout e2e tests expect "Opłacone".
- R19.3: in "admin processes order" the order is already "Opłacone" when the admin opens it, the admin no longer clicks "Opłacone", and the history assertion counts the entries the admin now writes.
- R20: the header comment of "admin processes order" states the flow and history the test asserts.
  Verify: npx playwright test tests/e2e/checkout.spec.ts tests/e2e/admin-orders.spec.ts => All tests pass with `stripe listen` forwarding to the app

### T9 - Document the webhook payment flow

Delivers: ARCHITECTURE and README describe the real Stripe payment flow with the webhook.
Covers: R21, R22
Files: ARCHITECTURE.md, README.md
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:

- R21.1: ARCHITECTURE §9.1 describes the real flow (stock reservation, 30-minute session, completed and expired events, `ProcessedStripeEvent`), with no "Fake PAID"; the restatements of the old flow at its other places follow.
- R21.2: §9.2 describes the webhook handling of `checkout.session.completed` and `checkout.session.expired` per R2-R11, without stock decrement on completed or `payment_intent.payment_failed`.
- R21.3: ADR-005 is marked superseded.
- R21.4: the OrderStatus enum comment states PAID is set by the webhook or the admin.
- R21.5: the §16 rows of phase 2 and phase 3 match the built phases.
- R22.1: README "Płatności (Stripe)" describes the webhook `/api/webhooks/stripe` and `STRIPE_WEBHOOK_SECRET`, including its value in the CI e2e job.
- R22.2: it describes running `stripe listen --forward-to localhost:3000/api/webhooks/stripe` locally.
- R22.3: it states that on Preview orders stay PENDING because the webhook endpoint is registered only for the production domain.
  Verify: npx prettier --check ARCHITECTURE.md README.md => All matched files use Prettier code style
