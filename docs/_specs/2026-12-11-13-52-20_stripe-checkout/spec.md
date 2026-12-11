# Stripe Checkout instead of Fake PAID (Issue #73), phase P1 - Checkout Session, redirect and payment page

Placed orders stay PENDING and the customer pays on the Stripe Checkout page, with a payment page for retrying.

## Goal

Today an order gets status PAID right after submit ("Fake PAID"), without any payment. The shop must take real card payments through Stripe, and the order status must reflect the payment. This affects customers (guests and logged-in) and the shop owner. This phase sends the customer to pay on Stripe and lets them retry an unfinished payment. Confirming the payment comes in a later phase (D1).

## Requirements

- R1: Placing an order creates it with status PENDING, reserves stock by decrementing it, deletes the cart and writes exactly one history row (no status -> PENDING). [CHANGED - was: the order was changed to PAID right after submit with reason "fake payment", giving two history rows]
- R2: Placing an order no longer changes it to PAID. [REMOVES - reason: the order got PAID with no payment at all; the order status must reflect the payment]
- R3: After the order is saved, a Stripe Checkout Session is created for it as set in D4 and D5. Its `success_url` is the thank-you page `/checkout/<number>/thank-you` and its `cancel_url` is `/checkout/<number>/payment`. Its id is saved in the order's `stripeCheckoutSessionId`.
- R4: Placing an order returns the Stripe Checkout URL, and the checkout form sends the browser there with a full-page navigation. The submit button stays disabled until the redirect. [CHANGED - was: the action returned the thank-you URL and the form navigated to it]
- R5: The confirmation email is still sent in the background right after the order is placed, as today.
- R6: When `STRIPE_SECRET_KEY` is not set, placing an order creates no order and returns a server error. The customer sees the toast "Coś poszło nie tak" with the error ID, and the error is reported to Sentry through the existing action error path.
- R7: When creating the Checkout Session fails after the order was saved (for example during a Stripe API outage), the error is reported to Sentry. The customer is sent to `/checkout/<number>/payment` with a message about a payment problem and the "Zapłać ponownie" button. The order stays PENDING until the customer retries or the admin cancels it.
- R8: A new page `/checkout/<number>/payment` has the same access rules as the thank-you page; anyone else gets a 404. What it shows depends on the order status:
  - R8.1: PENDING: the order number, the items, the total, the text "Płatność nie została dokończona" and the "Zapłać ponownie" button.
  - R8.2: PAID: a redirect to the thank-you page.
  - R8.3: CANCELLED: the text "Zamówienie zostało anulowane, bo płatność nie została dokończona" and a link to the shop.
- R9: As long as the order is PENDING, "Zapłać ponownie" creates a new Checkout Session for that same order as in R3, overwrites `stripeCheckoutSessionId` and sends the browser to Stripe.
- R10: After paying on the Stripe page, the customer lands on the thank-you page, which shows the order as "Oczekuje na płatność". [CHANGED - was: the thank-you page showed "Opłacone"]
- R11: The Stripe keys of D6 are documented in these places:
  - R11.1: the environment configuration, as an optional pair required in production
  - R11.2: `.env.example`, with both variables
  - R11.3: the README, in a section on payments (Stripe): the test account, the two variables in Vercel for Production and Preview, and the GitHub secret for e2e
- R12: The CI e2e job gets `STRIPE_SECRET_KEY` from a GitHub secret (test key) that the user sets.

## Out of scope

- Nothing changes an order to PAID or CANCELLED automatically. Orders keep their reserved stock until the admin changes them, and only test keys are used.
- Restoring a cart from an order.
- Expiring stale PENDING orders; no cron is added.
- ARCHITECTURE updates (P2).

## Must not change

- The order lock order (cart first, then variants in ascending order), and a concurrent second submit still ends in `CART_EMPTY`.
- Availability validation and invoice validation.
- For a guest, the order cookie is still set and the guest cart cookie is still cleared. The layout is still revalidated after placing an order.
- The guest order cookie and the access rules of the thank-you page.
- The admin status actions (D10).
- Checkout form validation, and how it shows business errors and traceId errors.
- All tests except those named in D11 and D12.

## Decisions

- D1: The change is split into two phases. This spec builds P1; P2 (webhook and idempotency) comes later (Q18). Rejected: one PR with the whole change (about 19 behaviours).
- D2: Stock stays reserved (decremented) when the PENDING order is placed, as today, and a change to CANCELLED returns it through the existing status change (Q1). Rejected: decrement stock only after PAID (as ARCHITECTURE §9.2 says), because two customers could pay for the last item at the same time.
- D3: The cart is deleted when the order is placed, as today, and the payment is retried on the same PENDING order (R9) (Q2). Rejected: keep the cart until PAID and let the customer place a new order.
- D4: A Checkout Session expires after 30 minutes. It carries `client_reference_id` = the order id, and the order stores its latest session id in a new nullable field `Order.stripeCheckoutSessionId` (Q3, Q6). Rejected: the 24h expiry (Stripe default); finding the order only by `client_reference_id` without a stored session id.
- D5: The Stripe page shows each order item as its own line: product name with the variant, unit gross price in grosze as an integer, and quantity. The currency is PLN, the order email is prefilled as `customer_email`, card is the only payment method, and the 0.00 zł shipping is not shown as a line (Q7). Rejected: one line "Zamówienie <number>" with the total.
- D6: The shop uses its own Stripe account in test mode. `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are an optional server pair, required in production and set by hand in Vercel for Production and Preview. Locally the webhook goes through `stripe listen --forward-to localhost:3000/api/webhooks/stripe` (used from P2 on) (Q5). Rejected: provisioning Stripe through the Vercel Marketplace first, because the local Vercel CLI 53.3.2 is too old to check it.
- D7: A missing `STRIPE_SECRET_KEY` fails order placement (R6), so local dev and e2e need test keys (Q16). Rejected: create a PENDING order and show a "payments unavailable" payment page.
- D8: A failed session creation leaves the order PENDING and sends the customer to the payment page (R7) (Q12). Rejected: cancel the order at once and show an error toast, because the cart could not be recovered.
- D9: Retrying happens on a separate payment page (R8) (Q11). Rejected: a retry button on the thank-you page.
- D10: The admin panel is unchanged: from PENDING the admin can still mark an order "Opłacone" (PAID) or cancel it (Q9). Rejected: PAID set only by the webhook.
- D11: The integration tests of order placement change from PAID to PENDING (stock reserved, cart deleted, one history row). The Stripe API is mocked with MSW on `api.stripe.com`. New integration tests cover session creation (line items, expiry, client_reference_id, saved session id) and the payment page (PENDING retry, PAID redirect, CANCELLED text, session failure) (Q14). Rejected: mocking the Stripe client with `vi.mock`.
- D12: E2E uses real Stripe in test mode. The guest checkout goes through the Stripe hosted page with card 4242 4242 4242 4242 and ends on the thank-you page. The checkout tests expect "Oczekuje na płatność", and the admin orders test first clicks "Opłacone" by hand as the admin (Q13). Rejected: e2e posting a signed event itself; e2e stopping at the redirect to checkout.stripe.com.
- D13: Production and Preview use test-mode keys (Q17).

## Contracts

- Data schema: new nullable field `Order.stripeCheckoutSessionId` (D4).
- Configuration keys: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (D6).
- Route: `/checkout/<number>/payment` (R8).
- Placing an order returns the Stripe Checkout URL instead of the thank-you URL (R4).

## Constraints

- No network calls to Stripe are made inside the order transaction.
- Before the change works, the user creates a Stripe account in test mode, puts the test keys in `.env.local` and in Vercel (Production and Preview), and adds the GitHub secret `STRIPE_SECRET_KEY` (test key).
- Assumed, not verified: the latest stable `stripe` npm package is used with its default API version.
- Assumed, not verified: Stripe allows a Checkout Session expiry from 30 minutes to 24 hours.
- Assumed, not verified: the `sameSite: lax` order cookie is sent on the top-level GET back from Stripe, so guests can see the thank-you and payment pages.

## Tests

Integration tests run on the real database through the order placement action and the payment page, with the Stripe API mocked through MSW (D11). E2E tests go through the real Stripe hosted page in test mode (D12).

## Code

- features/orders/services/order.service.ts:84-150 | `placeOrder`: one transaction locks the cart, then the variants in ascending order, checks availability, snapshots prices, creates the PENDING order with items and a history row, at :145 changes it to PAID with reason "fake payment", decrements stock, deletes the cart, returns `{ orderId, orderNumber }` | R1, R2, R3, R6
- features/orders/services/order.service.ts:48-78 | `changeStatus`: checks the transition table, updates guarded by the current status, writes an `OrderStatusChange` row (null actor = system), returns stock on CANCELLED | R1, R2
- features/orders/transitions.ts:5-12 | transition table: PENDING -> PAID or CANCELLED; PAID -> PROCESSING or CANCELLED; PROCESSING -> SHIPPED or CANCELLED; SHIPPED -> DELIVERED; DELIVERED and CANCELLED terminal | R2, R9
- features/orders/repositories/order.repository.ts:24-67 | creates the PENDING order with items and history, guarded status update | R1
- features/orders/actions/place-order.action.ts:26-54 | `placeOrderAction`: calls `placeOrder` with country "Polska", COURIER shipping at 0.00, invoice fields only when required; for a guest clears the guest cart cookie and sets the order cookie; revalidates the layout; sends the confirmation email in `after()`; returns the thank-you URL | R4, R5, R6, R7
- lib/routes.ts:13 | `CHECKOUT_THANK_YOU(n)` = `/checkout/${n}/thank-you` | R3, R4
- features/checkout/components/checkout-form.tsx:184-187, 365-370 | on success sets redirecting and calls `router.replace(result.data)`; the submit button is disabled through `pending={redirecting}`; error displays (unexpected toast, field errors, business alert on step 3, traceId toast) | R4, R6
- i18n/pl/checkout/checkout.json:32 | submit label "Zamawiam i płacę" | R4
- prisma/schema.prisma:213-238 | `Order` without payment or Stripe fields; money `Decimal(10,2)` in złoty; `currency` defaults to "PLN"; history model `OrderStatusChange` | R3, R9
- prisma/migrations/20261204120000_add_order_number_seq | latest migration | R3
- package.json | no `stripe` or `@stripe/*` package | R3
- env.ts | no Stripe variable | R6, R11
- .env.example | no Stripe entries | R11
- tests/mocks/handlers.ts | MSW handles only Resend | R3, R7, R9
- proxy.ts | matches only `/admin/:path*` and `/account/:path*` | R8
- features/orders/services/order.service.ts:157-166 | `getOrderForViewer`: guest by signed order cookie, logged-in user by `userId`, else `notFound()`; no status filter | R8, R10
- lib/orders/order-cookie.ts | signed order cookie `__dg_order`, `sameSite: "lax"`, 24h | R8, R10
- app/checkout/[orderNumber]/thank-you/page.tsx:49-52 | renders the order of any status, PENDING included | R10
- i18n/pl/orders/orders.json:3-4 | labels "Oczekuje na płatność" (PENDING), "Opłacone" (PAID) | R10
- features/cart/repositories/cart.repository.ts | no helper restores a cart from an order | R1
- features/admin/components/admin-order-status-actions.tsx:40 | status actions from `allowedTransitions` | R2
- tests/integration/order-place.integration.test.ts:195, 222-231, 265 | asserts PAID, 2 history rows with reason "fake payment", guest PAID | R1, R2
- tests/integration/checkout-place-order.integration.test.ts:~158, ~214 | title "składa opłacone zamówienie", asserts PAID | R1, R2
- tests/e2e/helpers/guest-checkout.ts | `placeGuestOrder` clicks "Zamawiam i płacę" and expects URL `/checkout/DG-.../thank-you` | R4, R10
- tests/e2e/checkout.spec.ts:18-22, 52 | expects "Opłacone" | R10
- tests/e2e/admin-orders.spec.ts:10, 36 | expects "Opłacone", then W realizacji, Wysłane, Dostarczone | R2
- .github/workflows/ci.yml | CI e2e job without Stripe secret | R12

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

### P1 - Checkout Session, redirect and payment page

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
