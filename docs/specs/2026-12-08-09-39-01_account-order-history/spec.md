# Account order history - P1: order list

Issue #49 "Historia zamówień /account/orders", phase P1: a logged-in customer's paginated order list.

## Goal

A logged-in customer has no view of their orders, so they cannot check an order's status or what they bought. No account pages exist yet, and nothing in the orders feature lists a user's orders today. This run delivers phase P1 (the order list) of the Phase 2 scope in ARCHITECTURE.md §16; order details are phase P2, a later run (see ## Phases).

## Requirements

- R1: A guest opening any page under /account (/account/:path\*) is redirected to /login?callbackUrl=<original path>; a logged-in user reaches the page. Every future /account page is protected the same way without per-page code. [CHANGED - was: login protection covers only /admin]
- R2: After logging in from the R1 redirect, the user returns to the original /account path; /account/orders passes the existing safe-redirect check of callbackUrl.
- R3: The Polish order status labels live in a shared namespace orders.statuses.{PENDING,PAID,PROCESSING,SHIPPED,DELIVERED,CANCELLED} with the texts "Oczekuje na płatność", "Opłacone", "W realizacji", "Wysłane", "Dostarczone", "Anulowane"; the checkout thank-you page takes its status labels from it. [CHANGED - was: labels exist only at checkout.thankYou.statuses.*, used by the thank-you page]
- R4: A shared date helper formats a moment in time in the pl-PL locale and the Europe/Warsaw time zone, in two formats: date-only dd.MM.yyyy and date-time dd.MM.yyyy, HH:mm.
- R5: The page /account/orders has the heading and browser tab title "Moje zamówienia".
- R6: The page lists only the orders whose owner is the logged-in user, sorted by creation time descending, ties broken by order number descending.
- R7: The list is a semantic table with the column headers Numer, Data, Status, Kwota; on narrow screens the table scrolls horizontally.
- R8: Each row shows: the order number as a link to /account/orders/<orderNumber>; the creation date in the date-only format of R4; the status as its Polish label from R3; the total formatted as money in pl-PL / PLN with the existing money formatter.
- R9: Until phase P2 exists, the order number link of R8 leads to a 404 page.
- R10: The list shows 10 orders per page, selected by the URL parameter page; pageCount = max(1, ceil(total / 10)). The existing shared pagination control is shown (previous/next and "Strona {page} z {pageCount}"), and nothing when pageCount <= 1.
- R11: A missing or invalid page value (not an integer >= 1) shows page 1, parsed the same way as on the product list page.
- R12: A page value greater than pageCount redirects to the last page, as the product list page does.
- R13: A user with no orders sees an empty state instead of the table, modeled on the products empty state (dashed card, icon, title, description, call-to-action button): the lucide Package icon (as the "Zamówienia" menu item), title "Nie masz jeszcze zamówień", description "Gdy złożysz zamówienie, zobaczysz je tutaj.", button "Przeglądaj produkty" linking to /products.
- R14: While the list page loads, a skeleton of the list is shown.
- R15: When loading the list fails, the page shows the error message "Nie udało się wczytać zamówień." and a "Spróbuj ponownie" button that retries.
- R16: In the user menu, "Zamówienia" is an enabled link to /account/orders; "Profil" stays disabled; the comment about disabled items refers only to the profile page. [CHANGED - was: both "Profil" and "Zamówienia" disabled, with the comment "Wyłączone do czasu powstania stron profilu i zamówień"]
- R17: The seed orders appear on the list of their owner with the same fields as any other order (assumed: they belong to the admin seed user).

## Out of scope

- Order details page /account/orders/<orderNumber> (phase P2).
- Cancelling an order by the customer.
- Guest orders (placed without an account) in the history.
- A profile page; "Profil" in the user menu stays disabled.
- E2E tests.

## Must not change

- Login protection of /admin.
- The thank-you page renders exactly the same texts as today, and its tests keep passing.
- The login callbackUrl flow: the login page reads callbackUrl, it is validated as a safe redirect path, and the user returns to it after login.
- Pagination of the product list page.

## Decisions

- D1: Protect /account by extending the auth authorized callback and the proxy matcher to /account/:path\* (R1), matching ARCHITECTURE.md :1452-1466 and :1531-1538. Rejected: auth check and redirect inside each page, because it must be repeated per page.
- D2: Move the status labels to the shared orders.statuses namespace (R3), because the admin orders issue #53 will reuse them. Rejected: reusing checkout.thankYou.statuses.\* on account pages.
- D3: The list shows the date only (R8), because it is enough to recognise an order; the time is shown in the details (P2). Rejected: date-time on the list too.
- D4: The list is a semantic table (R7), because four data columns compared across rows read most easily as a table. Rejected: a list of cards with the whole card as a link.
- D5: No database migration: the existing index on (userId, status) starts with userId and is enough for the per-user order count. Rejected: adding an index on (userId, createdAt).
- D6: 10 orders per page (R10), because it keeps a short page of tabular data and is a typical order list size in shops. Rejected: 12 (the product list page size) and 20.
- D7: Enable "Zamówienia" and keep "Profil" disabled in the user menu (R16), because "Profil" announces a profile page that comes later, so the menu layout does not change. Rejected: enabling "Zamówienia" and removing "Profil".
- D8: A loading skeleton and an error boundary scoped to the order list (R14, R15), following the product list pattern, so a read error stays within the orders section with a retry while the header and menu keep working. Rejected: loading only, with errors handled higher up.
- D9: Heading and title "Moje zamówienia" (R5), because it is shorter and personal, consistent with the "Zamówienia" menu item. Rejected: "Historia zamówień".
- D10: The empty state uses the Package icon and a description (R13), because the Package icon matches the "Zamówienia" menu item and the description tells what to expect, as in the products empty state. Rejected: the ShoppingBag icon; no description.
- D11: The list error message is "Nie udało się wczytać zamówień." (R15), because it names exactly what failed, and the "Spróbuj ponownie" button already offers the retry. Rejected: "Coś poszło nie tak. Spróbuj ponownie za chwilę."

## Contracts

```
GET /account/orders?page=<n>        order list (R5-R15); guest -> /login?callbackUrl=<original path> (R1)
GET /account/orders/<orderNumber>   order details URL linked from the list; 404 until P2 (R9)

i18n: orders.statuses.PENDING | PAID | PROCESSING | SHIPPED | DELIVERED | CANCELLED (R3)
```

## Constraints

- Data: the list uses existing Order fields only: orderNumber (unique), userId (nullable), status (OrderStatus: PENDING, PAID, PROCESSING, SHIPPED, DELIVERED, CANCELLED), total Decimal(10,2), currency (default "PLN"), createdAt (timestamptz). No schema change (D5).
- Auth.js v5 with JWT sessions and sign-in page /login, which redirects unauthenticated users with the callbackUrl parameter by default.
- i18n is the project's own t(key, params) (dot path, {param} placeholders, returns the key when missing), usable in both server and client components; the user menu is a client component.

## Tests

- Integration (node, real database, each file seeds and purges its own data, session mocked with a user id, page rendered to static markup; the checkout thank-you integration test is the template): the list shows only the logged-in user's orders, in descending order, paginated by 10.
- Component (jsdom, colocated): the order list, the empty state, the user menu with "Zamówienia" enabled as a link (no user menu test exists today; the header tests mock it).
- Unit: the authorized callback lets /account through only with a session.
- No E2E.

## Phases

Shared by the phases:

- ROUTES.ACCOUNT_ORDERS plus a function building the detail URL /account/orders/<orderNumber> in lib/routes.ts.
- orders.statuses i18n namespace (I8).
- pl-PL Europe/Warsaw date helper with date-only and date-time formats (I10).

### P1 - Lista zamówień

- authorized callback and proxy.ts matcher cover /account/:path\*; a guest goes to /login?callbackUrl=<original path>.
- Status labels moved from checkout.thankYou.statuses._ to orders.statuses._; the thank-you page renders identical text.
- Date helper in lib/ (Intl.DateTimeFormat "pl-PL", Europe/Warsaw): dd.MM.yyyy and dd.MM.yyyy, HH:mm.
- /account/orders: semantic table Numer (link to details), Data (dd.MM.yyyy), Status (Polish), Kwota (formatMoney); only the user's orders, createdAt desc then orderNumber desc; horizontal scroll on narrow screens; no migration.
- Pagination 10 per page with components/shared/pagination.tsx and ?page= (invalid -> 1, above pageCount -> redirect to the last page).
- OrdersEmptyState: dashed card, icon, "Nie masz jeszcze zamówień", button "Przeglądaj produkty" -> /products.
- User menu: "Zamówienia" enabled as a link to /account/orders; "Profil" stays disabled; comment refers only to the profile.
- loading.tsx skeleton; error.tsx in app/account/orders/ with "Spróbuj ponownie"; heading and title "Moje zamówienia".
- Tests: integration (own orders only, desc order, pagination of 10), component (list, empty state, user menu), unit (authorized for /account). No E2E.

### P2 - Szczegóły zamówienia

- Presentational components (address, items, summary, invoice) extracted from the thank-you page into features/orders/components; the thank-you page renders identical output and its integration tests stay unchanged.
- /account/orders/[orderNumber]: access through getOrderForViewer with only the user's userId (no guest cookie); a foreign or missing order gives 404.
- Content: number, created date-time, status, email, shipping address and method, invoice if present, items, summary.
- Status history from OrderStatusChange, oldest first: Polish toStatus and dd.MM.yyyy, HH:mm (Europe/Warsaw); no reason, no author; no entries -> text "Brak historii statusów".
- Back link "Wróć do zamówień" to list page 1; title "Zamówienie {numer}"; loading.tsx.
- Tests: integration (404 for foreign and missing, history, invoice), component test of the history. No E2E.
- Seed orders lack fullName and use lowercase "courier"; shown with the same raw-value fallback as the thank-you page; the seed is not fixed (assumed).
