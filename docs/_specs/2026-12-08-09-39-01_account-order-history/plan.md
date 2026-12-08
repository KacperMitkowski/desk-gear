Invoke the viber:spec-implementor skill to implement this plan.

# Account order history - P1: order list

Spec: docs/\_specs/2026-12-08-09-39-01_account-order-history/spec.md
Plan: C:/Users/Dell/.claude/plans/tidy-beaming-meadow-of-5a508089-fa1e-415d-86fd-5fb5f132f8c2.md
Issue: #49

## Order

- Wave 1: T1, T2, T3
- Wave 2: T4
- Wave 3: T5, T7, T9
- Wave 4: T6
- Wave 5: T8

## Tasks

### T1 - Protect /account pages with the login redirect

Delivers: A guest opening any /account page lands on /login with callbackUrl set to the original path and returns there after login; a logged-in user reaches the page; /admin stays protected as before.
Covers: R1, R2, D1
Files: lib/auth/auth.config.ts, proxy.ts, +lib/auth/auth.config.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: authConfig.callbacks.authorized | lib/auth/auth.config.test.ts
Model: sonnet
DoD:

- `authorized` returns false for a request to /account and to /account/orders without a session, so Auth.js sends the guest to /login?callbackUrl=<original path> (R1, R2).
- `authorized` returns true for /account and /account/orders with a session user (R1).
- `authorized` still returns false for /admin without a session and true with one, and true for a public path such as /products without a session (Must not change: /admin protection).
- The existing safe-redirect check of callbackUrl accepts /account/orders and /account, proven in lib/auth/auth.config.test.ts (R2).
- The matcher in proxy.ts covers /account/:path\* beside the existing /admin entry, so every page under /account runs through `authorized` without per-page code (R1, D1) (no test).
  Verify: npx vitest run lib/auth/auth.config.test.ts => all tests pass

### T2 - Move order status labels to the shared orders namespace

Delivers: The Polish order status labels are available under orders.statuses.\* and the thank-you page shows exactly the same status texts as before, now read from there.
Covers: R3, D2
Files: +i18n/pl/orders/orders.json, i18n/messages.ts, i18n/pl/checkout/checkout.json, app/checkout/[orderNumber]/thank-you/page.tsx, tests/integration/checkout-thank-you.integration.test.ts
Blocked-by: none
TDD: none (refactor)
Tests: integration
Seam: ThankYouPage (app/checkout/[orderNumber]/thank-you/page) | tests/integration/checkout-thank-you.integration.test.ts
Model: sonnet
DoD:

- i18n/pl/orders/orders.json holds statuses.PENDING..CANCELLED with the texts of R3, and i18n/messages.ts registers it as the orders namespace, so `t("orders.statuses.PAID")` returns "Opłacone".
- The thank-you page reads its status label from `orders.statuses.${order.status}`; the thankYou.statuses block is gone from i18n/pl/checkout/checkout.json.
- The existing thank-you integration tests pass unchanged (Must not change: thank-you texts).
  Verify: npx vitest run tests/integration/checkout-thank-you.integration.test.ts => all tests pass

### T3 - Add the pl-PL Europe/Warsaw date formatting helper

Delivers: Code can format a moment in time as dd.MM.yyyy or dd.MM.yyyy, HH:mm in Polish locale and Warsaw time.
Covers: R4
Files: +lib/date/format.ts, +lib/date/format.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: date-only and date-time format functions of lib/date/format.ts | lib/date/format.test.ts
Model: sonnet
DoD:

- The date-only function formats a Date as dd.MM.yyyy in the Europe/Warsaw time zone, including a UTC moment late in the evening that falls on the next day in Warsaw (R4).
- The date-time function formats a Date as dd.MM.yyyy, HH:mm in Europe/Warsaw, with correct winter and summer time offsets (R4).
  Verify: npx vitest run lib/date/format.test.ts => all tests pass

### T4 - Show the logged-in user's orders on /account/orders

Delivers: A logged-in customer opening /account/orders sees "Moje zamówienia" and a table of only their own orders, newest first, each row with the number linking to the order URL, date, Polish status and amount.
Covers: R5, R6, R7, R8, R9, R17, D3, D4, D5, D9
Files: lib/routes.ts, i18n/pl/orders/orders.json, features/orders/types.ts, features/orders/repositories/order.repository.ts, features/orders/services/order.service.ts, +app/account/orders/page.tsx, +features/orders/components/orders-list.tsx, +features/orders/components/orders-list.test.tsx, +tests/integration/account-orders.integration.test.ts
Blocked-by: T2, T3
TDD: required
Tests: integration
Seam: AccountOrdersPage (app/account/orders/page) | features/orders/components/orders-list.test.tsx, tests/integration/account-orders.integration.test.ts
UI: saas-dashboards, mobile, accessibility, typography
Model: sonnet
DoD:

- The page rendered with a mocked session lists the session user's orders only, none of another user's or of guest orders, ordered by createdAt descending and, for equal createdAt, by orderNumber descending, read through a new per-user repository query and service function with no schema change (R6, D5).
- An order with an ORD- seed-style number owned by the user appears on the list with the same columns as any other order (R17).
- OrdersList renders a semantic table with the column headers Numer, Data, Status, Kwota inside a horizontally scrolling wrapper (R7, D4).
- Each row of OrdersList shows the order number as a link to the detail URL built by the new lib/routes.ts function (/account/orders/<orderNumber>), the createdAt in the date-only format of T3's helper, the status label from orders.statuses.\*, and the total through formatMoney (R8, D3).
- The page shows the heading "Moje zamówienia" and exports metadata with the title "Moje zamówienia", texts kept in i18n/pl/orders/orders.json; lib/routes.ts holds ROUTES.ACCOUNT_ORDERS = /account/orders (R5, D9) (no test).
- No route exists under app/account/orders/ for an order number, so the link of R8 leads to the 404 page (R9) (no test).
  Verify: npx vitest run features/orders/components/orders-list.test.tsx tests/integration/account-orders.integration.test.ts => all tests pass

### T5 - Paginate the order list by 10 with the page parameter

Delivers: The order list shows 10 orders per page chosen by ?page=, with the shared pagination control, falling back to page 1 for an invalid value and redirecting to the last page for one past the end.
Covers: R10, R11, R12, D6
Files: +features/orders/constants.ts, features/orders/types.ts, features/orders/repositories/order.repository.ts, features/orders/services/order.service.ts, +features/orders/services/order.service.test.ts, app/account/orders/page.tsx, tests/integration/account-orders.integration.test.ts
Blocked-by: T4
TDD: required
Tests: integration
Seam: AccountOrdersPage (app/account/orders/page) | features/orders/services/order.service.test.ts, tests/integration/account-orders.integration.test.ts
UI: layout-spacing
Model: sonnet
DoD:

- With the repository mocked, the list-for-user service returns items, total, page and pageCount = max(1, ceil(total / 10)) (0 -> 1, 10 -> 1, 11 -> 2) and requests the slice of ORDERS_PAGE_SIZE = 10 from features/orders/constants.ts for the given page, proven in features/orders/services/order.service.test.ts (R10, D6).
- With the repository mocked, a missing or invalid page value (not an integer >= 1, e.g. "abc", "0", "-1") resolves to page 1, parsed the same way as the product list page, proven in features/orders/services/order.service.test.ts (R11).
- With the repository mocked, a page value greater than pageCount is reported with the last page, so the caller can redirect to it, proven in features/orders/services/order.service.test.ts (R12).
- With 11 orders of the user, page=2 lists the 11th order and the page shows components/shared/pagination.tsx with "Strona 2 z 2"; a user with at most 10 orders sees no pagination control (R10, D6).
- page=abc shows page 1 of the user's orders (R11).
- A page value greater than pageCount redirects to /account/orders?page=<pageCount>, as the product list page does (R12).
  Verify: npx vitest run features/orders/services/order.service.test.ts tests/integration/account-orders.integration.test.ts => all tests pass

### T6 - Show an empty state for a user without orders

Delivers: A logged-in user with no orders sees the empty state card with a button to browse products instead of the table.
Covers: R13, D10
Files: i18n/pl/orders/orders.json, +features/orders/components/orders-empty-state.tsx, +features/orders/components/orders-empty-state.test.tsx, app/account/orders/page.tsx, tests/integration/account-orders.integration.test.ts
Blocked-by: T4
TDD: required
Tests: integration
Seam: AccountOrdersPage (app/account/orders/page) | features/orders/components/orders-empty-state.test.tsx, tests/integration/account-orders.integration.test.ts
UI: components-states, accessibility
Model: sonnet
DoD:

- The page rendered for a user with no orders shows the empty state and no table (R13).
- OrdersEmptyState renders, modeled on the products empty state, a dashed card with the lucide Package icon, the title, the description and the "Przeglądaj produkty" button linking to /products, texts of R13 kept in i18n/pl/orders/orders.json (R13, D10).
  Verify: npx vitest run features/orders/components/orders-empty-state.test.tsx tests/integration/account-orders.integration.test.ts => all tests pass

### T7 - Show a skeleton while the order list loads

Delivers: While /account/orders loads, the user sees a skeleton of the order list.
Covers: R14, D8
Files: +app/account/orders/loading.tsx
Blocked-by: T4
TDD: none (shape)
Tests: none
Seam: none
UI: components-states, saas-dashboards
Model: sonnet
DoD:

- app/account/orders/loading.tsx renders a skeleton shaped like the heading and the order table, following the product list loading pattern (R14, D8).
  Verify: npx tsc --noEmit => exits 0

### T8 - Show a retryable error when the order list fails to load

Delivers: When loading the order list fails, the orders section shows "Nie udało się wczytać zamówień." with a "Spróbuj ponownie" button that retries, while the header and menu keep working.
Covers: R15, D8, D11
Files: +app/account/orders/error.tsx, i18n/pl/orders/orders.json
Blocked-by: T4
TDD: none (shape)
Tests: none
Seam: none
UI: components-states, accessibility
Model: sonnet
DoD:

- app/account/orders/error.tsx is a client error boundary, following app/products/error.tsx, that shows the message of R15 and a "Spróbuj ponownie" button calling `reset`, texts kept in i18n/pl/orders/orders.json (R15, D8, D11).
  Verify: npx tsc --noEmit => exits 0

### T9 - Enable the Zamówienia link in the user menu

Delivers: In the user menu, "Zamówienia" is a working link to /account/orders while "Profil" stays disabled.
Covers: R16, D7
Files: components/layout/user-menu.tsx, +components/layout/user-menu.test.tsx
Blocked-by: T4
TDD: none (shape)
Tests: unit
Seam: UserMenu | components/layout/user-menu.test.tsx
UI: components-states, accessibility
Model: sonnet
DoD:

- With the menu opened, "Zamówienia" is an enabled menu item rendered as a link to ROUTES.ACCOUNT_ORDERS (/account/orders) and "Profil" is still disabled (R16, D7).
- The comment above the disabled item refers only to the profile page (R16).
  Verify: npx vitest run components/layout/user-menu.test.tsx => all tests pass
