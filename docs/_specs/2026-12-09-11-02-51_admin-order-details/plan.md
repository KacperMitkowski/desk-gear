Invoke the viber:spec-implementor skill to implement this plan.

# Admin order details and status change (#53, P2)

Spec: docs/\_specs/2026-12-09-11-02-51_admin-order-details/spec.md
Plan: C:/Users/Dell/.claude/plans/tidy-beaming-meadow-of-5a508089-fa1e-415d-86fd-5fb5f132f8c2.md
Issue: #53

## Order

- Wave 1: T1, T2
- Wave 2: T3
- Wave 3: T4, T7
- Wave 4: T5
- Wave 5: T6
- Wave 6: T8
- Wave 7: T9, T10

## Tasks

### T1 - Fix shipping data of the seed orders

Delivers: The seed orders ORD-000001..ORD-000008 show a full name, country "Polska" and shipping method "COURIER", also after the seed re-runs.
Covers: R22, D8
Files: prisma/seed.ts
Blocked-by: none
TDD: none (shape)
Tests: none
Seam: none
Model: haiku
DoD:

- The seed's create branch of ORD-000001..ORD-000008 writes the shipping address and method of R22 (no test).
- The seed's upsert update branch of the same orders writes the same values, so a re-run over existing orders fixes them (no test).
  Verify: npx tsc --noEmit => exit code 0

### T2 - Move guest checkout e2e steps to a shared helper

Delivers: The checkout e2e spec places its guest order through a shared helper that returns the order number, and still passes.
Covers: D5
Files: +tests/e2e/helpers/guest-checkout.ts, tests/e2e/checkout.spec.ts
Blocked-by: none
TDD: none (refactor)
Tests: integration
Seam: guest checkout helper | tests/e2e/checkout.spec.ts
Model: sonnet
DoD:

- tests/e2e/helpers/guest-checkout.ts exports a helper that runs the guest checkout steps and returns the order number read from the thank-you URL as D5 states.
- tests/e2e/checkout.spec.ts uses the helper for its guest checkout steps instead of its own copy and passes unchanged in its assertions.
  Verify: npx playwright test tests/e2e/checkout.spec.ts => all tests passed

### T3 - Show order details page in the admin panel

Delivers: The administrator opens an order from the panel list and sees its back link, heading, data list with "Klient", items and summary; an unknown number answers 404.
Covers: R1, R2, R3, R4, R7
Files: features/orders/types.ts, features/orders/repositories/order.repository.ts, features/orders/services/order.service.ts, +app/admin/orders/[number]/page.tsx, +tests/integration/admin-order-details.integration.test.ts, i18n/pl/admin/admin.json, lib/routes.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: getOrderForAdmin(orderNumber) in features/orders/services/order.service.ts | tests/integration/admin-order-details.integration.test.ts
UI: data-display, layout-spacing, typography, accessibility
Model: sonnet
DoD:

- The panel's own order read by number (a new repository function and getOrderForAdmin beside findOrderByNumber and getOrderForViewer, which stay unchanged, D2) returns the order for an existing number regardless of who asks (R1).
- getOrderForAdmin calls notFound() for an unknown number (R2).
- The read tells whether the order has a user account, so "Klient" reads "Konto" or "Gość" (R4).
- /admin/orders/[number] renders, top to bottom, the back link "Wróć do zamówień" to the unfiltered list, the heading, the data list and the items and summary of R3, reusing the existing order view components unchanged (no test).
- The tab title, the panel content placement and the 65ch data list follow R7 (no test).
- The ADMIN_ORDER comment in lib/routes.ts no longer says the details answer 404 (no test).
  Verify: npx vitest run tests/integration/admin-order-details.integration.test.ts => all tests passed

### T4 - Add loading and error states to the order details page

Delivers: The details page shows its own loading state, and on a failed load "Nie udało się wczytać zamówienia." with "Spróbuj ponownie" that retries.
Covers: R8
Files: +app/admin/orders/[number]/loading.tsx, +app/admin/orders/[number]/error.tsx, +app/admin/orders/[number]/error.test.tsx, i18n/pl/admin/admin.json
Blocked-by: T3
TDD: required
Tests: composite
Seam: error boundary of app/admin/orders/[number]/error.tsx | app/admin/orders/[number]/error.test.tsx
UI: states, accessibility
Model: sonnet
DoD:

- The error boundary shows the R8 message and "Spróbuj ponownie", and clicking it calls the retry, as app/admin/orders/error.tsx does for the list.
- app/admin/orders/[number]/loading.tsx renders the page's own loading state (no test).
  Verify: npx vitest run app/admin/orders/[number]/error.test.tsx => all tests passed

### T5 - Show status history with author on the details page

Delivers: The details page shows the status history with label, Warsaw time and author e-mail or "System", and "Brak historii statusów" when empty.
Covers: R3, R9, R10, D2, D9
Files: features/orders/types.ts, features/orders/repositories/order.repository.ts, +features/admin/components/admin-order-status-history.tsx, +features/admin/components/admin-order-status-history.test.tsx, app/admin/orders/[number]/page.tsx, tests/integration/admin-order-details.integration.test.ts, i18n/pl/admin/admin.json
Blocked-by: T3
TDD: required
Tests: integration
Seam: getOrderForAdmin(orderNumber) in features/orders/services/order.service.ts and the panel status history component in features/admin/components/admin-order-status-history.tsx | tests/integration/admin-order-details.integration.test.ts, features/admin/components/admin-order-status-history.test.tsx
UI: data-display, states, typography
Model: sonnet
DoD:

- The panel read returns per history entry the author's e-mail, and none for an entry without author or with a deleted author (R9, D2); the customer read path stays unchanged.
- The panel status history component shows per entry the status label, the time and the author's e-mail, or "System" when there is none (R9).
- With no entries the component keeps the heading "Historia statusów" and shows "Brak historii statusów" (R10, D9).
- The details page renders the panel status history last, as R3 orders it (no test).
  Verify: npx vitest run tests/integration/admin-order-details.integration.test.ts features/admin/components/admin-order-status-history.test.tsx => all tests passed

### T6 - Keep list filters on the way back from order details

Delivers: Opening an order from a filtered or paged list and clicking "Wróć do zamówień" returns to the same list address.
Covers: R5, R6, D1
Files: +features/orders/admin-order-back.ts, +features/orders/admin-order-back.test.ts, app/admin/orders/page.tsx, features/admin/components/admin-orders-table.tsx, tests/integration/admin-orders-list.integration.test.ts, app/admin/orders/[number]/page.tsx
Blocked-by: T3
TDD: required
Tests: integration
Seam: back parse and details address builder in features/orders/admin-order-back.ts and the panel list page app/admin/orders/page.tsx | features/orders/admin-order-back.test.ts, tests/integration/admin-orders-list.integration.test.ts
Hard: security: the back parameter is an open-redirect surface; its validation must reject every unsafe or foreign path R6 lists.
Model: opus
DoD:

- The details address builder adds the list address as an encoded `back` parameter, and none for no filter and page 1 (R5).
- The back parse accepts only the values R6 accepts and returns the unfiltered list for every other value or none (R6).
- The list page passes its current address to the table, and each number link uses the builder; the stale 404 comment in the table is gone (no test).
- The details page's "Wróć do zamówień" links to the parsed `back` address (no test).
- tests/integration/admin-orders-list.integration.test.ts passes with only its number extraction regex changed to stop at `?`; every other line of the file, every assertion included, stays unchanged.
  Verify: npx vitest run features/orders/admin-order-back.test.ts tests/integration/admin-orders-list.integration.test.ts => all tests passed

### T7 - Add the admin action that changes an order status

Delivers: An administrator can change an order status through changeOrderStatusAction; guests and other roles are rejected with the new texts and the status stays unchanged.
Covers: R17, R18, R19, R20
Files: +features/admin/actions/change-order-status.action.ts, +tests/integration/admin-change-order-status.integration.test.ts, i18n/pl/common/errors.json, features/admin/CLAUDE.md
Blocked-by: none
TDD: required
Tests: integration
Seam: changeOrderStatusAction({ orderId, toStatus }) in features/admin/actions/change-order-status.action.ts | tests/integration/admin-change-order-status.integration.test.ts
Model: sonnet
DoD:

- An admin change writes a status history entry with that admin as author (R17) and revalidates the panel list and the details page.
- Without a session the action returns the UNAUTHORIZED message, for another role the FORBIDDEN message, and the status stays unchanged in both cases (R19); errors.json holds both texts.
- Cancelling returns the ordered quantities to stock (R18), proven as a delta on own test data.
- A disallowed transition returns the ORDER_INVALID_STATUS_TRANSITION message, and an unknown order id returns the unexpected server error (R20).
- features/admin/CLAUDE.md no longer says the first admin actions come later and names this action with its ADMIN requirement (no test).
  Verify: npx vitest run tests/integration/admin-change-order-status.integration.test.ts => all tests passed

### T8 - Show status change buttons on the order details page

Delivers: The section "Zmień status" shows one button per allowed transition, changes the status on click with toasts and refresh, and shows "Brak dostępnych zmian statusu" for terminal statuses.
Covers: R3, R11, R12, R13, R15, R16, R21, D3, D4, D7
Files: features/orders/transitions.ts, features/orders/transitions.test.ts, +features/admin/components/admin-order-status-actions.tsx, +features/admin/components/admin-order-status-actions.test.tsx, app/admin/orders/[number]/page.tsx, i18n/pl/admin/admin.json
Blocked-by: T3, T7
TDD: required
Tests: composite
Seam: allowedTransitions(from) in features/orders/transitions.ts and AdminOrderStatusActions in features/admin/components/admin-order-status-actions.tsx | features/orders/transitions.test.ts, features/admin/components/admin-order-status-actions.test.tsx
UI: states, accessibility
Model: sonnet
DoD:

- allowedTransitions(from) returns the targets R11 lists per status and none for DELIVERED and CANCELLED; isTransitionAllowed stays as it is.
- The section shows one button per allowed transition labelled as R11 and D3 state, "Anuluj zamówienie" destructive and last, and no reason field (R11, R13).
- For a terminal status the section shows "Brak dostępnych zmian statusu" and no buttons (R12).
- While a change runs every button is disabled and the clicked one shows a spinner (R15).
- A success shows the toast "Status zmieniony" and refreshes the page (R16).
- A business or auth error, an unexpected error with its id, and a thrown exception each show the toast R21 gives, and the page refreshes after each (R21, D4).
- The details page places the section below the data list and before the items (R3, D7) (no test).
  Verify: npx vitest run features/orders/transitions.test.ts features/admin/components/admin-order-status-actions.test.tsx => all tests passed

### T9 - Confirm order cancellation in a dialog

Delivers: "Anuluj zamówienie" opens a confirmation, and only its confirming button cancels the order.
Covers: R14, D6
Files: +components/ui/alert-dialog.tsx, features/admin/components/admin-order-status-actions.tsx, features/admin/components/admin-order-status-actions.test.tsx, i18n/pl/admin/admin.json
Blocked-by: T8
TDD: required
Tests: composite
Seam: AdminOrderStatusActions in features/admin/components/admin-order-status-actions.tsx | features/admin/components/admin-order-status-actions.test.tsx
UI: overlays, accessibility, states
Model: sonnet
DoD:

- components/ui/alert-dialog.tsx is the shadcn alert-dialog generated on the existing radix-ui dependency, not edited by hand, and package.json gains no dependency (D6) (no test).
- Clicking "Anuluj zamówienie" opens the confirmation with the R14 text and buttons, focus on "Wróć", and does not call the action.
- "Wróć" and Escape close the confirmation without calling the action.
- Only the confirming "Anuluj zamówienie" calls the action with CANCELLED.
  Verify: npx vitest run features/admin/components/admin-order-status-actions.test.tsx => all tests passed

### T10 - Add the e2e "admin processes order"

Delivers: An e2e run places a guest order, and the seeded admin finds it on the list, opens it and moves it to DELIVERED with the history showing the admin.
Covers: R16, R17, D5
Files: +tests/e2e/admin-orders.spec.ts
Blocked-by: T2, T5, T8
TDD: none (shape)
Tests: integration
Seam: e2e "admin processes order" | tests/e2e/admin-orders.spec.ts
Model: haiku
DoD:

- The spec places its own order through the T2 helper, logs in as the seeded admin, searches the order on the panel list and opens it.
- It moves the order PAID -> W realizacji -> Wysłane -> Dostarczone, seeing the new status after each change.
- At the end the history shows three entries with the admin e-mail and the section shows no status buttons.
  Verify: npx playwright test tests/e2e/admin-orders.spec.ts => 1 passed
