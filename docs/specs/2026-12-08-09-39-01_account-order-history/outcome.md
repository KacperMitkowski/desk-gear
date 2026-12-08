# Outcome: Account order history - P1: order list

Issue: #49

## Summary

Delivered: a logged-in customer can open /account/orders and see their own orders (R5, R6, R17) in a table with Numer, Data, Status and Kwota (R7, R8), paginated by 10 with the page parameter (R10-R12), with an empty state (R13), a loading skeleton (R14) and a retryable error (R15). Order numbers link to /account/orders/<orderNumber>, which is a 404 until P2 (R9). Any page under /account sends a guest to /login?callbackUrl=<original path> and returns them there after login (R1, R2). The status labels are shared in orders.statuses (R3), the pl-PL Europe/Warsaw date helper exists (R4), and "Zamówienia" in the user menu is an enabled link (R16). All 9 tasks are done and the tests pass.
Not delivered: none
Spec drift: none
Next: nothing for P1; the order details page /account/orders/<orderNumber> is phase P2, a later run.

## Tasks

- T1 - Protect /account pages with the login redirect: done 313bbea
- T2 - Move order status labels to the shared orders namespace: done 9309462
- T3 - Add the pl-PL Europe/Warsaw date formatting helper: done 47407b6
- T4 - Show the logged-in user's orders on /account/orders: done d64e789
- T5 - Paginate the order list by 10 with the page parameter: done 5056b1d
- T6 - Show an empty state for a user without orders: done 6c64c6a
- T7 - Show a skeleton while the order list loads: done 6e49bef
- T8 - Show a retryable error when the order list fails to load: done 9233570
- T9 - Enable the Zamówienia link in the user menu: done 42af470

## Phases

Shared by the phases:

- ROUTES.ACCOUNT_ORDERS plus a function building the detail URL /account/orders/<orderNumber> in lib/routes.ts.
- orders.statuses i18n namespace (I8).
- pl-PL Europe/Warsaw date helper with date-only and date-time formats (I10).

### P1 - Lista zamówień (built)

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
