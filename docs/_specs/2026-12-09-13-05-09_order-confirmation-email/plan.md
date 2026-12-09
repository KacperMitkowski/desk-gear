Invoke the viber:spec-implementor skill to implement this plan.

# Order confirmation email

Spec: docs/\_specs/2026-12-09-13-05-09_order-confirmation-email/spec.md
Plan: C:/Users/Dell/.claude/plans/tidy-beaming-meadow-of-5a508089-fa1e-415d-86fd-5fb5f132f8c2.md
Issue: #50

## Order

- Wave 1: T1
- Wave 2: T2

## Tasks

### T1 - Add sendOrderConfirmation with the order confirmation email

Delivers: Calling sendOrderConfirmation with a placed order's number sends that order's confirmation email through Resend, and logs instead of sending when the order is missing, Resend is not configured or the send fails.
Covers: R1, R3, R4, R5, R6, R7, R8, R9, R10, D2, D3, D4, D5, D6
Files: +features/orders/services/order-confirmation.service.ts, +lib/email/templates/order-confirmation.tsx, i18n/pl/orders/orders.json, +tests/integration/order-confirmation.integration.test.ts, lib/email/templates/reset-password.tsx, lib/email/resend.ts, features/orders/repositories/order.repository.ts, tests/integration/password-reset-request.integration.test.ts, tests/mocks/handlers.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: sendOrderConfirmation(orderNumber) | tests/integration/order-confirmation.integration.test.ts
Model: sonnet
DoD:

- For an existing order, sendOrderConfirmation sends exactly one Resend request addressed to the order's email with the subject of R3 (R1, R3).
- The sent body holds, in the order of R4, the heading, order number, placement date in Europe/Warsaw as "dd.MM.yyyy, HH:mm", each item with name, variant attributes, quantity, unit price and line value, the amounts "Produkty", "Kurier 0,00 zł" and "Razem", and the shipping address, money formatted as in R4.
- The body holds no image element for any item (R7).
- The "Faktura" block with NIP and billing address is in the body only for an order with an invoice (R5).
- The "Zobacz zamówienie" button linking to `{AUTH_URL}/account/orders/{numer}` is in the body only for an order with a userId; a guest order's body has no such link (R6).
- For an unknown order number no Resend request is sent and an error tagged `[order-confirmation]` with the order number is logged (R8).
- With the Resend API key or sender missing no Resend request is sent and, outside production, a `console.info("[order-confirmation] ...")` with the order number and recipient is logged (R9).
- With Resend answering 500 the call resolves without throwing and logs the `console.error` of R10.
- The Polish texts of the email come from new keys in i18n/pl/orders/orders.json through `t()` (no test).
- The template follows the inline style of lib/email/templates/reset-password.tsx; the service reuses sendEmail and isEmailEnabled from lib/email/resend.ts and findOrderByNumber from features/orders/repositories/order.repository.ts; the test follows the MSW and env override setup of tests/integration/password-reset-request.integration.test.ts and the default Resend handler of tests/mocks/handlers.ts; these five files stay unchanged (no test).
  Verify: npx vitest run --project=integration tests/integration/order-confirmation.integration.test.ts => all tests pass

### T2 - Send the confirmation email after placing an order

Delivers: Placing an order, as a guest or with an account, sends one confirmation email after the thank-you URL is returned, and a send failure leaves the order placed.
Covers: R1, R2, R10, R11, D1, D7
Files: features/orders/actions/place-order.action.ts, +tests/integration/checkout-place-order-email.integration.test.ts, tests/integration/checkout-place-order.integration.test.ts, tests/integration/checkout-place-order-invoice.integration.test.ts, .github/workflows/ci.yml, features/orders/CLAUDE.md, README.md, ARCHITECTURE.md
Blocked-by: T1
TDD: required
Tests: integration
Seam: placeOrderAction with after() mocked | tests/integration/checkout-place-order-email.integration.test.ts, tests/integration/checkout-place-order.integration.test.ts, tests/integration/checkout-place-order-invoice.integration.test.ts
Model: sonnet
DoD:

- After a successful placeOrder, placeOrderAction schedules sendOrderConfirmation(orderNumber) with `after()` from `next/server`: no Resend request is made before the scheduled callback runs, and running it sends exactly one email to the order's email (R1, R2).
- With Resend answering 500 and the callback run at once, the order is saved and placeOrderAction returns success with the thank-you URL, unchanged from before (R10).
- The existing placeOrderAction tests in checkout-place-order.integration.test.ts and checkout-place-order-invoice.integration.test.ts mock `after` from `next/server` and pass unchanged otherwise.
- The e2e job comment at the placeholder Resend pair in .github/workflows/ci.yml states R11 (no test).
- The placeOrderAction line in features/orders/CLAUDE.md, the RESEND_API_KEY row in README.md and the Phase 2 item "Email potwierdzenia (Resend)" in ARCHITECTURE.md reflect the confirmation email (no test).
  Verify: npx vitest run --project=integration tests/integration/checkout-place-order-email.integration.test.ts tests/integration/checkout-place-order.integration.test.ts tests/integration/checkout-place-order-invoice.integration.test.ts => all tests pass
