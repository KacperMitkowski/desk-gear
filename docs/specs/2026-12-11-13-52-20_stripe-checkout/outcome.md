# Outcome: Stripe Checkout instead of Fake PAID, P1: Checkout Session, redirect and payment page

Issue: #73

## Summary

Delivered: a placed order stays PENDING with stock reserved, cart deleted and one history row, and is no longer set to PAID (R1, R2). A Stripe Checkout Session is created for it (30-minute expiry, per-item lines in PLN, card only, customer_email, client_reference_id, saved stripeCheckoutSessionId, success and cancel URLs) and the checkout form sends the browser to Stripe with the button disabled (R3, R4). The confirmation email is still sent in the background (R5). Without STRIPE_SECRET_KEY placing an order fails with a server error and traceId (R6). When session creation fails the customer lands on the payment page with a payment-problem message (R7). The page `/checkout/<number>/payment` shows PENDING with "Zapłać ponownie", redirects PAID to thank-you and shows the CANCELLED text with a shop link (R8). "Zapłać ponownie" creates a new session for the same PENDING order (R9). The thank-you page shows "Oczekuje na płatność" (R10). Stripe keys are documented in env.ts, .env.example and README, and the CI e2e job gets the secret (R11, R12).
Not delivered: none
Spec drift: R8.2 "PAID: a redirect to the thank-you page" - the build also redirects PROCESSING, SHIPPED and DELIVERED to the thank-you page. R4 "Placing an order returns the Stripe Checkout URL" - after a session failure (R7) it returns the relative payment page URL `/checkout/<number>/payment?paymentProblem=1`.
Next: the test run was skipped (tests: SKIP in facts), so nothing is verified by a test verdict. Without STRIPE_SECRET_KEY, checkout-place-order-invoice and order-place integration tests fail locally (CI has a placeholder pair). The Stripe e2e card payment was not run (needs real test keys). Minor findings left standing: stale header comment in tests/e2e/admin-orders.spec.ts (says three admin history entries, test expects four); unused `orderNumber` prop in features/orders/components/retry-payment-button.tsx. The user must create the Stripe test account, set the keys in .env.local and Vercel, and add the GitHub secret. P2 (webhook, idempotency) is still to do.

## Tasks

- T1 - Add nullable Order.stripeCheckoutSessionId with its migration: done 84d79aa
- T2 - Keep a placed order PENDING instead of changing it to PAID: done 9d1d6ae
- T3 - Fail order placement when STRIPE_SECRET_KEY is missing: done c720981
- T4 - Send the customer to Stripe Checkout after placing an order: done d84dd2c
- T5 - Show the payment page of an order by its status: done 0dfd63d
- T6 - Retry the payment of a PENDING order with a new session: done 57c52e0
- T7 - Send the customer to the payment page when session creation fails: done cc9a584

## Notes

### T1

- decision | Migration folder name and timestamp (DoD.2 needs one after 20261204120000) | 20261211120000_add_order_stripe_checkout_session_id; SQL taken from prisma migrate diff between the committed schema and the new one (no database needed), so it holds only the ADD COLUMN statement

### T2

- decision | admin-orders e2e history count after the added manual "Opłacone" click | expected 4 admin-authored entries instead of 3 (the PENDING entry has no author email)
- Minor | tests/e2e/admin-orders.spec.ts:48 | The header comment still says "ma trzy wpisy z e-mailem admina jako autorem (R17)", but the test now expects four admin entries: "toHaveCount(4)".

### T3

- decision | how placeOrderAction fails without the key | it calls getStripeClient() first in the toActionResult callback (before getCartContext/placeOrder); the client throws a plain Error so it maps to a server error with traceId and reportError
- decision | getStripeClient is lazy and cached (module-level), not built at import, because STRIPE_SECRET_KEY is optional in env.ts

### T4

- decision | order of the Stripe call in placeOrderAction | createCheckoutSession runs last, after cookies, revalidatePath and after(sendOrderConfirmation): the guest keeps access to the order and the email (R5) goes out even when Stripe fails; a Stripe failure propagates as a server error (the R7 fallback to the payment page is not in T4)
- decision | expiry | expires_at = now + 30 min + 60 s margin, because Stripe rejects less than 30 minutes at creation and the value is computed before the request travels
- decision | payment method | stripe 23.3.0 types have no `payment_method_types` on Checkout Session create; used `allowed_payment_method_types: ["card"]`
- decision | line name | "<product> (<formatVariantAttributes>)", just the product name when there are no attributes
- decision | navigation | window.location.assign(url); the form test stubs the `location` global

### T5

- decision | statuses other than PENDING and CANCELLED | PAID, PROCESSING, SHIPPED and DELIVERED all redirect to the thank-you page (they are post-payment states; the spec names only PAID)
- decision | RetryPaymentButton in T5 | a plain non-interactive button (no "use client", no handler) that takes `orderNumber` (kept as `data-order-number`) so T6 can wire the retry action without touching the page
- Minor | features/orders/components/retry-payment-button.tsx:105 | Leftover: the `orderNumber` prop is used only as `data-order-number={orderNumber}`, which no DoD clause needs (its comment says it is for the R9 action of a later task); no effect on behaviour.

### T6

- decision | error code for a retry on a non-PENDING order | reused ORDER_INVALID_STATUS_TRANSITION (business error, text "Ta zmiana statusu zamówienia jest niedozwolona") to avoid editing app-error.ts and errors.json outside Files
- decision | order the viewer may not see | left to `getOrderForViewer` -> `notFound()`, which `toActionResult` turns into a server error with traceId (reported to Sentry); the button shows it as the same error toast
- decision | busy label for the retry button (optional in fix T6-1) | spinner only, label kept as "Zapłać ponownie": a new i18n key would edit i18n/pl/checkout/checkout.json outside Files

### T7

- decision | payment-problem flag and where it lives | query param `?paymentProblem=1` on the payment page URL; the literal sits in place-order.action.ts (a "use server" file cannot export a constant) and in the page (`lib/routes.ts` is outside Files)
- decision | the returned relative URL | the action returns a relative path; the checkout form's `window.location.assign` handles it like the absolute Stripe URL

### Close

- final review | Minor | tests/e2e/admin-orders.spec.ts:11 | The header comment still says the history "ma trzy wpisy z e-mailem admina jako autorem (R17)", but the test now has the admin click "Opłacone" first and asserts `toHaveCount(4)` (line 57, "Historia: cztery wpisy z autorem będącym adminem").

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
