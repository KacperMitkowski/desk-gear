Invoke the viber:spec-implementor skill to implement this plan.

# Admin orders list at /admin/orders with filters, search and paging (issue #53, P1)

Spec: docs/\_specs/2026-12-08-14-46-43_admin-orders-list/spec.md
Plan: C:/Users/Dell/.claude/plans/tidy-beaming-meadow-of-5a508089-fa1e-415d-86fd-5fb5f132f8c2.md
Issue: #53

## Order

- Wave 1: T1
- Wave 2: T2, T3
- Wave 3: T4
- Wave 4: T5
- Wave 5: T6

## Tasks

### T1 - Show all orders in a paged table at /admin/orders

Delivers: An administrator opening "Zamówienia" in the panel sees all orders in a table, newest first, 20 per page, instead of a 404.
Covers: R1, R2, R3, R4, R5, R12, R16, D1, D2, D5, D6
Files: lib/routes.ts, features/admin/components/admin-nav.tsx, features/admin/components/admin-nav.test.tsx, tests/integration/admin-panel-access.integration.test.ts, i18n/messages.ts, features/orders/constants.ts, features/orders/types.ts, features/orders/repositories/order.repository.ts, features/orders/services/order.service.ts, +features/orders/admin-order-filters.ts, +features/orders/admin-order-filters.test.ts, +app/admin/orders/page.tsx, +features/admin/components/admin-orders-table.tsx, +features/admin/components/admin-orders-empty-state.tsx, i18n/pl/admin/admin.json, ARCHITECTURE.md, +tests/integration/admin-orders-list.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: parseAdminOrderFilters, listOrdersForAdmin, app/admin/orders/page | features/orders/admin-order-filters.test.ts, tests/integration/admin-orders-list.integration.test.ts
UI: saas-dashboards, accessibility, typography
Model: sonnet
DoD:

- Parsing the URL search params of the list gives page 1 when `page` is missing, not an integer or below 1, and the given page otherwise (R5).
- `listOrdersForAdmin` returns the orders newest first by time placed, ties by order number descending (R3), 20 per page with total, page and pageCount; a page beyond the last comes back as `page > pageCount` (R4, R5); proven on the test's own orders with the reserved number prefix and `*.desk-gear.test` e-mails, never on absolute counts.
- /admin/orders with a page beyond the last redirects to the last page (R5).
- /admin/orders renders a semantic table with the R2 columns: number linking to `ROUTES.ADMIN_ORDER(number)`, date via `formatDateTime`, e-mail, Polish status label from orders.statuses, total via `formatMoney`; below it the existing Pagination control (R2, R4).
- `ROUTES.ADMIN_ORDERS` and `ROUTES.ADMIN_ORDER(number)` exist in lib/routes.ts and the panel nav link "Zamówienia" is built from `ROUTES.ADMIN_ORDERS`; features/admin/components/admin-nav.test.tsx and tests/integration/admin-panel-access.integration.test.ts still expect the link /admin/orders "Zamówienia", follow the nav change where needed and stay green (R1).
- The page has the h1 "Zamówienia" and the metadata title "Zamówienia", texts from a new orders section of i18n/pl/admin/admin.json that resolve through its registration in i18n/messages.ts, adjusted there if the new keys do not resolve (R1, D5) (no test).
- With no orders and no filter set the page shows "Brak zamówień" (R12) (no test).
- ARCHITECTURE.md §3.4 and the DataTable row of §10.4 say admin lists are server-rendered tables with filters in URL search params, without TanStack Table (R16, D1) (no test).
  Verify: npx vitest run features/orders/admin-order-filters.test.ts tests/integration/admin-orders-list.integration.test.ts features/admin/components/admin-nav.test.tsx tests/integration/admin-panel-access.integration.test.ts => all tests pass

### T2 - Show a list-shaped skeleton while the orders list loads

Delivers: While /admin/orders loads, the administrator sees a skeleton shaped like the filters, the table and the pagination.
Covers: R14, D4
Files: +app/admin/orders/loading.tsx
Blocked-by: T1
TDD: none (shape)
Tests: none
Seam: none
UI: components-states, saas-dashboards
Model: sonnet
DoD:

- app/admin/orders/loading.tsx renders a skeleton of the filter row, a table with the R2 columns and the pagination, used instead of the dashboard skeleton (R14, D4).
  Verify: npx tsc --noEmit => exits 0

### T3 - Show an error state with retry when the orders list fails

Delivers: When the orders list fails to load, the administrator sees "Nie udało się wczytać zamówień." and a "Spróbuj ponownie" button that retries.
Covers: R15
Files: +app/admin/orders/error.tsx, +app/admin/orders/error.test.tsx, i18n/pl/admin/admin.json
Blocked-by: none
TDD: none (shape)
Tests: unit
Seam: app/admin/orders/error | app/admin/orders/error.test.tsx
UI: components-states
Model: sonnet
DoD:

- app/admin/orders/error.tsx shows "Nie udało się wczytać zamówień." and a "Spróbuj ponownie" button calling `unstable_retry`, like app/admin/error.tsx; the component test proves the text and that clicking the button calls the retry (R15).
  Verify: npx vitest run app/admin/orders/error.test.tsx => all tests pass

### T4 - Filter the orders list by status

Delivers: Choosing a status above the table shows only orders in that status, kept in the URL, with a "Wyczyść filtry" button and an empty state for no matches.
Covers: R6, R9, R10, R11, R13, R17, D5
Files: features/orders/types.ts, features/orders/admin-order-filters.ts, features/orders/admin-order-filters.test.ts, features/orders/repositories/order.repository.ts, features/orders/services/order.service.ts, app/admin/orders/page.tsx, +features/admin/components/admin-orders-filters.tsx, +features/admin/components/admin-orders-filters.test.tsx, features/admin/components/admin-orders-empty-state.tsx, +features/admin/components/admin-orders-empty-state.test.tsx, i18n/pl/admin/admin.json, tests/integration/admin-orders-list.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: parseAdminOrderFilters, listOrdersForAdmin, AdminOrdersFilters, AdminOrdersEmptyState | features/orders/admin-order-filters.test.ts, features/admin/components/admin-orders-filters.test.tsx, features/admin/components/admin-orders-empty-state.test.tsx, tests/integration/admin-orders-list.integration.test.ts
UI: forms, components-states, saas-dashboards
Model: sonnet
DoD:

- Parsing gives the `status` param when it is one of the 6 statuses and no status filter for any other value (R6, R17).
- `listOrdersForAdmin` with a status filter returns only orders in that status, proven on the test's own orders (R6, R9).
- The filter Select offers "Wszystkie statusy" plus the 6 statuses with their Polish labels; choosing one writes `status` to the URL with `router.replace` and drops `page`, choosing "Wszystkie statusy" removes it (R6, R9, R10).
- "Wyczyść filtry" is shown only when a filter is set and removes all filter params and `page` from the URL (R11).
- The page reads the status from the URL, passes it to the list and keeps the filter params in the Pagination hrefs (R9).
- The empty state with a filter set shows "Brak zamówień pasujących do filtrów" with a "Wyczyść filtry" button, and with no filter set still shows "Brak zamówień"; features/admin/components/admin-orders-empty-state.test.tsx proves both branches (R12, R13).
  Verify: npx vitest run features/orders/admin-order-filters.test.ts features/admin/components/admin-orders-filters.test.tsx features/admin/components/admin-orders-empty-state.test.tsx tests/integration/admin-orders-list.integration.test.ts => all tests pass

### T5 - Filter the orders list by "Od" and "Do" dates

Delivers: Picking "Od" and "Do" days shows only orders placed from 00:00 of the "Od" day to the end of the "Do" day in Warsaw.
Covers: R7, R9, R10, R11, R17, R18, D3, D7
Files: features/orders/types.ts, features/orders/admin-order-filters.ts, features/orders/admin-order-filters.test.ts, lib/date/warsaw-day-week-start.ts, lib/date/warsaw-day-week-start.test.ts, features/orders/repositories/order.repository.ts, features/orders/services/order.service.ts, app/admin/orders/page.tsx, features/admin/components/admin-orders-filters.tsx, features/admin/components/admin-orders-filters.test.tsx, i18n/pl/admin/admin.json, tests/integration/admin-orders-list.integration.test.ts
Blocked-by: T4
TDD: required
Tests: integration
Seam: parseAdminOrderFilters, listOrdersForAdmin, AdminOrdersFilters | features/orders/admin-order-filters.test.ts, lib/date/warsaw-day-week-start.test.ts, features/admin/components/admin-orders-filters.test.tsx, tests/integration/admin-orders-list.integration.test.ts
UI: forms
Model: sonnet
DoD:

- Parsing gives `from`/`to` only for a valid calendar date in YYYY-MM-DD; any other value, including an impossible date like 2026-02-30, is no date filter (R17); an "Od" later than "Do" is kept as given (R18, D7).
- The Warsaw day boundaries give 00:00 of the "Od" day and the end of the "Do" day in Europe/Warsaw, also across a DST change (R7).
- `listOrdersForAdmin` with "Od"/"Do" includes orders placed at the first and last instant of those Warsaw days and excludes those just outside, and returns nothing for "Od" after "Do", proven on the test's own orders (R7, R18).
- The filters show native date inputs "Od" and "Do"; changing one writes `from`/`to` to the URL and drops `page`, and "Wyczyść filtry" appears when only a date is set (R7, R9, R10, R11, D3).
- The page reads the dates from the URL and passes them to the list (R9).
  Verify: npx vitest run features/orders/admin-order-filters.test.ts lib/date/warsaw-day-week-start.test.ts features/admin/components/admin-orders-filters.test.tsx tests/integration/admin-orders-list.integration.test.ts => all tests pass

### T6 - Search orders by number or e-mail

Delivers: Typing in "Szukaj po numerze lub e-mailu" shows, 300 ms after the last keystroke, only orders whose number or e-mail contains the text, combined with the other filters.
Covers: R8, R9, R10, R11
Files: features/orders/types.ts, features/orders/admin-order-filters.ts, features/orders/admin-order-filters.test.ts, features/orders/repositories/order.repository.ts, features/orders/services/order.service.ts, app/admin/orders/page.tsx, features/admin/components/admin-orders-filters.tsx, features/admin/components/admin-orders-filters.test.tsx, i18n/pl/admin/admin.json, tests/integration/admin-orders-list.integration.test.ts
Blocked-by: T4, T5
TDD: required
Tests: integration
Seam: parseAdminOrderFilters, listOrdersForAdmin, AdminOrdersFilters | features/orders/admin-order-filters.test.ts, features/admin/components/admin-orders-filters.test.tsx, tests/integration/admin-orders-list.integration.test.ts
UI: forms
Model: sonnet
DoD:

- Parsing gives the trimmed `q` param as the search text and no search for an empty value (R8).
- `listOrdersForAdmin` with a search text returns orders whose number (DG- and ORD- forms) or e-mail contains it, case-insensitive, and combined with status and dates returns only orders matching all of them, proven on the test's own orders (R8, R9).
- The search field "Szukaj po numerze lub e-mailu" writes `q` to the URL 300 ms after the last keystroke, not before, and drops `page`; "Wyczyść filtry" appears when only a search is set and clears the field (R8, R10, R11).
- The page reads the search text from the URL and passes it to the list (R9).
  Verify: npx vitest run features/orders/admin-order-filters.test.ts features/admin/components/admin-orders-filters.test.tsx tests/integration/admin-orders-list.integration.test.ts => all tests pass
