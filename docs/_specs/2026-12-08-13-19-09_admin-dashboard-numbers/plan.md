Invoke the viber:spec-implementor skill to implement this plan.

# Admin dashboard numbers (issue #51), phase P2

Spec: docs/\_specs/2026-12-08-13-19-09_admin-dashboard-numbers/spec.md
Plan: C:/Users/Dell/.claude/plans/tidy-beaming-meadow-of-5a508089-fa1e-415d-86fd-5fb5f132f8c2.md
Issue: #51

## Order

- Wave 1: T1, T4
- Wave 2: T2
- Wave 3: T3
- Wave 4: T5

## Tasks

### T1 - Show orders today and this week on the admin dashboard

Delivers: An admin opening /admin sees, under the kept h1, the tiles "Zamówienia dziś" and "Zamówienia w tym tygodniu" with order counts that match the database at the moment of the request.
Covers: R1, R2, R3, R4, R14, D1, D6, D7, D8, D9
Files: +lib/date/warsaw-day-week-start.ts, +lib/date/warsaw-day-week-start.test.ts, +features/admin/dashboard.queries.ts, +features/admin/dashboard.data.ts, +features/admin/components/dashboard-order-tiles.tsx, app/admin/page.tsx, i18n/pl/admin/admin.json, +tests/integration/admin-dashboard.integration.test.ts, tests/integration/admin-panel-access.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: getDashboardData(now?) from features/admin/dashboard.data.ts | lib/date/warsaw-day-week-start.test.ts, tests/integration/admin-dashboard.integration.test.ts, tests/integration/admin-panel-access.integration.test.ts
UI: saas-dashboards, layout-spacing
Model: sonnet
DoD:

- startOfWarsawDay(now) returns the instant of 00:00 Europe/Warsaw of the day of now, both in winter (UTC+1) and in summer (UTC+2) time, per R2 and D8.
- startOfWarsawWeek(now) returns the instant of Monday 00:00 Europe/Warsaw of the week of now, also when now is a Monday and when now is a Sunday, per R3.
- Both helpers return the correct instant when the day or the week contains a summer/winter time change (late March and late October), per R4.
- getDashboardData(now) returns ordersToday and ordersThisWeek that count orders of every status with createdAt from the R2/R3 start up to now: against the real database with a fixed now in 2020, test orders created with an explicit createdAt inside today, inside this week before today, just before the day start and just before Monday 00:00, including a week that spans a summer/winter time change, give exact counts; the test removes the rows it creates and does not rely on seed data (Constraints).
- getDashboardData() without an argument uses the current time as now (D8).
- The /admin page keeps the h1 and tab title "Panel administracyjny" and below it renders the two tiles side by side, each a Card with its label from the admin translations and a large number (no test).
- Rendering the /admin page twice with an order inserted between the renders shows "Zamówienia dziś" increased by one: the data is read fresh on every request with no caching (R14).
- tests/integration/admin-panel-access.integration.test.ts no longer asserts that /admin shows no digits; it still asserts the admin sees the h1 "Panel administracyjny" and its access cases pass unchanged.
  Verify: npx vitest run lib/date/warsaw-day-week-start.test.ts tests/integration/admin-dashboard.integration.test.ts tests/integration/admin-panel-access.integration.test.ts => all tests pass

### T2 - Show the order count of every status on the admin dashboard

Delivers: An admin on /admin sees, below the two tiles, the section "Zamówienia według statusu" with one tile per order status in enum order, each with its Polish label and the count of all orders in that status, 0 included.
Covers: R1, R5, R6, R7, D2, D6
Files: +features/admin/status-counts.ts, +features/admin/status-counts.test.ts, features/admin/dashboard.queries.ts, features/admin/dashboard.data.ts, +features/admin/components/dashboard-status-tiles.tsx, app/admin/page.tsx, i18n/pl/admin/admin.json, tests/integration/admin-dashboard.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: getDashboardData(now?) from features/admin/dashboard.data.ts | features/admin/status-counts.test.ts, tests/integration/admin-dashboard.integration.test.ts
UI: saas-dashboards, layout-spacing, mobile
Model: sonnet
DoD:

- toStatusCounts(groups) turns grouped status counts into exactly 6 entries in the R5 enum order, and a status missing from the groups gets count 0 (R6).
- getDashboardData() returns statusCounts whose count per status grows by exactly the number of test orders inserted in that status between two calls, against the real database, with no time window (R5); the test removes the rows it creates.
- The /admin page renders the section "Zamówienia według statusu" below the two tiles of T1, one Card tile per status with its label from orders.statuses.<STATUS> and its count (no test).
- The status tiles sit in a grid of 2 columns, 3 from md and 6 from lg, per R7 (no test).
  Verify: npx vitest run features/admin/status-counts.test.ts tests/integration/admin-dashboard.integration.test.ts => all tests pass

### T3 - Show low-stock variants of active products on the dashboard

Delivers: An admin on /admin sees, below the status section, "Niski stan magazynowy" with the count of low-stock variants and a list of up to 10 of them, or the empty-state text when there are none.
Covers: R1, R8, R9, R10, R11, D3, D4, D5, D6
Files: +features/admin/constants.ts, features/admin/dashboard.queries.ts, features/admin/dashboard.data.ts, +features/admin/components/dashboard-low-stock.tsx, +features/admin/components/dashboard-low-stock.test.tsx, app/admin/page.tsx, i18n/pl/admin/admin.json, tests/integration/admin-dashboard.integration.test.ts, tests/e2e/admin-panel.spec.ts
Blocked-by: T1, T2
TDD: required
Tests: integration
Seam: getDashboardData(now?) from features/admin/dashboard.data.ts | features/admin/components/dashboard-low-stock.test.tsx, tests/integration/admin-dashboard.integration.test.ts
UI: saas-dashboards, components-states
Model: sonnet
DoD:

- The low-stock threshold 5 and the list limit 10 are constants in features/admin/constants.ts (no test).
- getDashboardData() returns lowStockCount that grows by exactly 2 after inserting, against the real database, an active product with variants of stock 0 and 5, while variants of stock 6 and variants of an inactive product with stock 0 leave it unchanged (R8); the test removes the rows it creates.
- getDashboardData() returns at most 10 lowStockVariants sorted by stockQuantity ascending, then product name ascending, and a test variant with stock 0 whose product name sorts first appears in it (R9).
- Each lowStockVariants entry carries the product name, the attributes text produced by formatVariantAttributes from features/cart/format-variant-attributes.ts unchanged, and the stock (R10, D4).
- DashboardLowStock renders the header "Liczba wariantów: {count}" and per entry the product name, the attributes text under it and "Stan: {liczba}" on the right, with no link (R8, R10).
- DashboardLowStock with an empty list renders "Wszystkie warianty mają wystarczający stan" in place of the list (R11).
- The /admin page renders the section "Niski stan magazynowy" below "Zamówienia według statusu", so the page shows the tiles, the status section and the low-stock section top to bottom under the h1 (R1).
- tests/e2e/admin-panel.spec.ts, after the admin login round trip, still asserts the h1 "Panel administracyjny" and also asserts the section "Niski stan magazynowy" is visible on /admin (R1).
  Verify: npx vitest run features/admin/components/dashboard-low-stock.test.tsx tests/integration/admin-dashboard.integration.test.ts => all tests pass

### T4 - Show a dashboard-shaped skeleton while /admin loads

Delivers: While the dashboard data loads, /admin shows a skeleton with the shape of the two tiles, the status grid and the low-stock list.
Covers: R12
Files: +app/admin/loading.tsx
Blocked-by: none
TDD: none (shape)
Tests: none
Seam: none
UI: components-states, saas-dashboards
Model: sonnet
DoD:

- app/admin/loading.tsx renders a skeleton mirroring the dashboard layout of R1 and the R7 grid, built as app/account/orders/loading.tsx builds its skeleton.
  Verify: npx tsc --noEmit => exits 0

### T5 - Show an error view with retry when the dashboard fails

Delivers: When loading the dashboard data fails, /admin shows an alert "Nie udało się wczytać danych panelu." and a "Spróbuj ponownie" button that retries the load.
Covers: R13
Files: +app/admin/error.tsx, +app/admin/error.test.tsx, i18n/pl/admin/admin.json
Blocked-by: none
TDD: none (shape)
Tests: unit
Seam: default export of app/admin/error.tsx | app/admin/error.test.tsx
UI: components-states, accessibility
Model: sonnet
DoD:

- app/admin/error.tsx, a client component built as app/account/orders/error.tsx, renders role="alert" with "Nie udało się wczytać danych panelu." and a button "Spróbuj ponownie", both texts from the admin translations.
- Clicking "Spróbuj ponownie" calls the unstable_retry prop once.
  Verify: npx vitest run --project=unit app/admin/error.test.tsx => all tests pass
