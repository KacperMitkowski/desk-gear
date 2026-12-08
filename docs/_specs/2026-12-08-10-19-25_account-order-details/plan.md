Invoke the viber:spec-implementor skill to implement this plan.

# Account order details

Spec: docs/\_specs/2026-12-08-10-19-25_account-order-details/spec.md
Plan: C:/Users/Dell/.claude/plans/tidy-beaming-meadow-of-5a508089-fa1e-415d-86fd-5fb5f132f8c2.md
Issue: #49

## Order

- Wave 1: T1, T5
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4

## Tasks

### T1 - Extract shared order components from the thank-you page

Delivers: The thank-you page renders the same output as before, built from shared order components and the orders details texts.
Covers: R14, D2, D3
Files: app/checkout/[orderNumber]/thank-you/page.tsx, +features/orders/components/order-shipping-address.tsx, +features/orders/components/order-invoice-entry.tsx, +features/orders/components/order-invoice-entry.test.tsx, -features/checkout/components/thank-you-invoice-entry.tsx, -features/checkout/components/thank-you-invoice-entry.test.tsx, +features/orders/components/order-items.tsx, +features/orders/components/order-summary.tsx, i18n/pl/orders/orders.json, i18n/pl/checkout/checkout.json, tests/integration/checkout-thank-you.integration.test.ts, tests/integration/order-view-invoice.integration.test.ts
Blocked-by: none
TDD: none (refactor)
Tests: integration
Seam: app/checkout/[orderNumber]/thank-you/page | tests/integration/checkout-thank-you.integration.test.ts, tests/integration/order-view-invoice.integration.test.ts, features/orders/components/order-invoice-entry.test.tsx
Model: sonnet
DoD:

- The thank-you page renders its shipping address, invoice entry, items list and summary through the shared components of D2 in features/orders/components, and tests/integration/checkout-thank-you.integration.test.ts passes unchanged.
- The labels named in D3 live in the details group of i18n/pl/orders/orders.json, the thankYou group of i18n/pl/checkout/checkout.json keeps only metaTitle, title and continueShopping, and every rendered text of the thank-you page reads as before (R14).
- The invoice entry and its test live in features/orders/components (order-invoice-entry.tsx, order-invoice-entry.test.tsx), the old features/checkout/components files are deleted, and the moved test passes.
- The summary keeps the raw stored shipping method as {method} when no label exists for it (R8), as the thank-you page does today.
  Verify: npx vitest run tests/integration/checkout-thank-you.integration.test.ts tests/integration/order-view-invoice.integration.test.ts features/orders/components/order-invoice-entry.test.tsx => all tests pass, the two integration files unchanged

### T2 - Show a customer the details page of their own order

Delivers: A logged-in customer opening /account/orders/<orderNumber> for their own order sees its details; anyone else gets the global 404, a session without a user id goes to the login page.
Covers: R1, R2, R3, R4, R5, R6, R7, R8, R11, R14, D1, D4, D5, D6, D9
Files: +app/account/orders/[orderNumber]/page.tsx, features/orders/types.ts, features/orders/repositories/order.repository.ts, features/orders/services/order.service.ts, features/orders/CLAUDE.md, i18n/pl/orders/orders.json, +tests/integration/account-order-details.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: app/account/orders/[orderNumber]/page | tests/integration/account-order-details.integration.test.ts
UI: layout-spacing, typography, accessibility
Model: sonnet
DoD:

- For a session whose user owns a DG-9003-\* order, the page renders, top to bottom, the back link "Wróć do zamówień" to the order list page 1, the heading "Zamówienie {orderNumber}", the data list of R5 with "Data złożenia" as dd.MM.yyyy, HH:mm in Europe/Warsaw read from the createdAt that findOrderByNumber now returns (D1), then "Zamówione produkty" (R7) and "Podsumowanie" (R8) through the shared components of T1 (R1, R4, R5).
- For an order with an invoice the data list holds the "Faktura" entry with "NIP: {vatId}" and the billing address; for one without an invoice it holds none (R5).
- Another user's order, a guest order and a non-existent order number all throw the not-found digest, and a guest order cookie never grants access: the page passes only the user viewer to getOrderForViewer (R2, D5).
- A session without a user id throws the redirect digest to the login page (R3, D9).
- The browser tab title is the text of R6 (no test).
- An order whose shipping address lacks the full name and whose shipping method is the lowercase "courier" renders through the same shared components and fallback as on the thank-you page (R11) (no test).
- The only new texts are those of D4 for this page ("Data złożenia", "Wróć do zamówień", "Zamówienie {orderNumber}") in the details group of i18n/pl/orders/orders.json; all shared texts come from that group (R14) (no test).
- The doc comment of getOrderForViewer and features/orders/CLAUDE.md state that the account details page uses the user viewer only; the access check itself is unchanged (no test).
  Verify: npx vitest run tests/integration/account-order-details.integration.test.ts tests/integration/order-view-invoice.integration.test.ts => all tests pass

### T3 - Show the status history on the order details page

Delivers: The order details page ends with section "Historia statusów" listing the order's status changes oldest first, or "Brak historii statusów" when there are none.
Covers: R4, R9, R10, D1, D6
Files: features/orders/types.ts, features/orders/repositories/order.repository.ts, +features/orders/components/order-status-history.tsx, +features/orders/components/order-status-history.test.tsx, app/account/orders/[orderNumber]/page.tsx, i18n/pl/orders/orders.json, features/orders/CLAUDE.md, tests/integration/account-order-details.integration.test.ts
Blocked-by: T2
TDD: required
Tests: integration
Seam: app/account/orders/[orderNumber]/page | tests/integration/account-order-details.integration.test.ts, features/orders/components/order-status-history.test.tsx
UI: layout-spacing, typography, accessibility
Model: sonnet
DoD:

- The status history component renders an ordered list with, per entry, the Polish label of the new status and the change time as dd.MM.yyyy, HH:mm in Europe/Warsaw, without reason or author (R9).
- The status history component renders "Brak historii statusów" when the order has no status changes (R10).
- For a DG-9003-\* order with recorded status changes, the details page renders section "Historia statusów" last, after "Podsumowanie", with the entries oldest first, read by findOrderByNumber in the same query as the rest of the order (R4, R9, D1).
- The texts "Historia statusów" and "Brak historii statusów" are in the details group of i18n/pl/orders/orders.json, and features/orders/CLAUDE.md notes that the order view carries createdAt and the status history; the thank-you page does not display them (no test).
  Verify: npx vitest run tests/integration/account-order-details.integration.test.ts features/orders/components/order-status-history.test.tsx => all tests pass

### T4 - Show a retryable error when the order details fail to load

Delivers: When loading the order fails, the details page shows the alert of R12 with a "Spróbuj ponownie" button that retries the load.
Covers: R12, D7
Files: +app/account/orders/[orderNumber]/error.tsx, i18n/pl/orders/orders.json
Blocked-by: T1
TDD: none (shape)
Tests: none
Seam: none
UI: components-states, accessibility
Model: sonnet
DoD:

- app/account/orders/[orderNumber]/error.tsx is the route's own error boundary: it renders the message of R12 as an alert and a "Spróbuj ponownie" button whose click calls the boundary's reset, with both texts in the details group of i18n/pl/orders/orders.json.
  Verify: npx tsc --noEmit => exits with code 0

### T5 - Show a loading skeleton for the order details page

Delivers: While the order loads, the details page shows a skeleton shaped like the details page.
Covers: R13, D7
Files: +app/account/orders/[orderNumber]/loading.tsx
Blocked-by: none
TDD: none (shape)
Tests: none
Seam: none
UI: components-states, layout-spacing
Model: sonnet
DoD:

- app/account/orders/[orderNumber]/loading.tsx renders a skeleton following the layout of R4: back link, heading, data list, items, summary and history blocks.
  Verify: npx tsc --noEmit => exits with code 0
