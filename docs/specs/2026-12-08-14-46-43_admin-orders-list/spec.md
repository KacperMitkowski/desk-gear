# Admin orders list (issue #53, phase P1)

The "Zamówienia" list in the admin panel: all orders with filters, search and paging.

## Goal

Placed orders have to be handled by the administrator: seen, inspected and moved through statuses until delivery (issue #53). Today the admin panel's navigation link "Zamówienia" leads to a page that answers 404, so the administrator cannot see any order. This phase gives the administrator a list of all orders that can be filtered and searched; inspecting an order and changing its status come in phase P2 (see Phases).

## Requirements

- R1: /admin/orders, open to the same administrators as the rest of the panel, shows a heading "Zamówienia" and the browser tab title "Zamówienia"; the panel navigation link "Zamówienia" leads there instead of a 404. [CHANGED - was: the admin panel has a navigation link "Zamówienia" to /admin/orders that answers 404 today]
- R2: The list is a table with the columns: order number, date placed, customer e-mail, status, total.
  - The order number links to the order's details page at /admin/orders/<number>, which answers 404 until phase P2.
  - The date placed is shown as dd.MM.yyyy, HH:mm in Europe/Warsaw.
  - The status is shown with its Polish label from the existing order status labels.
  - The total is formatted like the totals in the customer order list.
- R3: Orders are sorted newest first by the time placed; orders placed at the same time are sorted by order number descending.
- R4: The list shows 20 orders per page with the existing pagination control.
- R5: A page value beyond the last page redirects to the last page; an invalid page value shows page 1.
- R6: Above the table, a status filter offers "Wszystkie statusy" plus the 6 statuses (PENDING, PAID, PROCESSING, SHIPPED, DELIVERED, CANCELLED) with their Polish labels; choosing a status shows only orders in that status.
- R7: Date filters "Od" and "Do" are native date inputs; both are inclusive and count whole days in Europe/Warsaw: from 00:00 of the "Od" day to the end of the "Do" day.
- R8: One search field "Szukaj po numerze lub e-mailu" shows the orders whose order number or customer e-mail contains the typed text, case-insensitive; the search applies 300 ms after the last keystroke.
- R9: All filters (R6-R8) live in the URL search params and combine with AND; opening a URL with filters shows the list filtered by them.
- R10: Changing any filter returns the list to page 1.
- R11: A "Wyczyść filtry" button appears when any filter is set and clears all of them.
- R12: With no order at all and no filter set, the page shows "Brak zamówień".
- R13: With filters set and no order matching them, the page shows "Brak zamówień pasujących do filtrów" with a "Wyczyść filtry" button.
- R14: While the list loads, the page shows a skeleton shaped like the list.
- R15: When the list fails to load, the page shows "Nie udało się wczytać zamówień." and a "Spróbuj ponownie" button that retries, like the customer order list's error state.
- R16: The architecture document §3.4 says admin lists are server-rendered tables with filters in URL search params, without TanStack Table. [CHANGED - was: ARCHITECTURE.md §3.4 plans TanStack Table for admin lists]
- R17: A status value in the URL that is not one of the 6 statuses, or an "Od"/"Do" value that is not a valid calendar date in YYYY-MM-DD, is treated as not set, the same way an invalid page shows page 1 (R5).
- R18: An "Od" day later than the "Do" day is applied as given: no order matches, so the page shows the R13 empty state.

## Out of scope

- Returns and complaints (issue #53).
- Editing order items (issue #53).
- The order details page and status change: phase P2 (see Phases).

## Must not change

- The customer order list /account/orders: its table, paging (10 per page) and query.
- The admin panel protection (role check in the proxy and in the panel layout: no session redirects to login with the return URL, a non-admin gets 404), the panel navigation and the dashboard /admin.
- The pagination control's behaviour, including rendering nothing when there is only one page.

## Decisions

- D1: The list is a semantic server-rendered table like the customer order list, without TanStack Table; R16 records this in the architecture document. Rejected: adding @tanstack/react-table and a shared DataTable reused by #52. Reason: filtering, sorting and paging all run on the server from URL params, so TanStack Table would do nothing on the client.
- D2: 20 orders per page (R4). Rejected: 10 per page, the same page size as the customer list.
- D3: Native date inputs for "Od" and "Do" (R7). Rejected: a calendar picker on the shadcn Calendar with date-fns (no date library is installed today).
- D4: The orders list has its own loading skeleton (R14). Rejected: no own loading state, falling back to the dashboard skeleton.
- D5: The admin list query (filters, search, paging) belongs to the orders feature, next to the existing order queries, because it concerns the order model; the admin page and its components (table, filters) and the panel texts (an orders section of the admin texts) belong to the admin feature; the routes /admin/orders and /admin/orders/<number> join the shared route map. Rejected: everything, including the query, in the admin feature.
- D6: The page is a server component that reads the list directly through the orders service, with no Server Action, as the architecture prescribes for reads.
- D7: An "Od" day later than the "Do" day is applied as given (R18). Rejected: swapping "Od" and "Do".

## Constraints

- An order's customer e-mail is stored case-insensitive and has no database index; the order number is unique; orders are indexed by status with time placed.
- Order numbers look like DG-<year>-<NNNN> for new orders and ORD-000001..ORD-000008 for seed orders; search (R8) covers both.
- The list columns (R2) read only the order number, time placed, e-mail, status and total, which every seed order has; the shipping address and shipping method are not shown in the list, so the seed orders' quirks there (no full name, shipping method "courier" in lowercase) do not affect this phase.

## Tests

- Unit tests of parsing the filter search params: defaults, invalid values, dates, page.
- Integration tests of the list against the real shared database: status filter, Warsaw day boundaries of the date filters, search by number and by e-mail, paging. The database is shared and seeded, so tests assert on their own data (a reserved order number prefix and e-mail), never on absolute counts.
- No E2E test in this phase. The CI E2E job migrates and seeds a fresh database before running E2E tests.

## Phases

Shared by the phases:

- Routes ROUTES.ADMIN_ORDERS ("/admin/orders") and ROUTES.ADMIN_ORDER(number) in lib/routes.ts.
- Panel texts in i18n/pl/admin/admin.json (orders section); status labels from orders.statuses.
- Order queries and service in features/orders (repository, service); admin pages, components and the action in features/admin.
- Dates in Europe/Warsaw, formatted dd.MM.yyyy, HH:mm (formatDateTime).

### P1 - Lista zamówień w panelu

- /admin/orders: semantic server table (number linking to details, date, e-mail, status, total), newest first with ties by number desc, 20 per page, Pagination, page beyond the last redirects to the last.
- Filters above the table: status Select ("Wszystkie statusy" + 6 statuses), "Od"/"Do" native date inputs inclusive whole days in Warsaw, search "Szukaj po numerze lub e-mailu" (contains, case-insensitive, 300 ms debounce); all in URL, AND; filter change returns to page 1; "Wyczyść filtry" when any filter is set.
- Empty states "Brak zamówień" and "Brak zamówień pasujących do filtrów" with "Wyczyść filtry"; loading.tsx skeleton; error.tsx "Nie udało się wczytać zamówień." with "Spróbuj ponownie" (unstable_retry).
- Heading and tab title "Zamówienia"; the panel nav link stops answering 404; ARCHITECTURE.md §3.4 says admin lists are server tables with filters in URL, no TanStack Table.
- Tests: unit of filter parsing; integration of the list (status, Warsaw day boundaries, search by number and e-mail, paging) on own test data.

### P2 - Szczegóły i zmiana statusu

- /admin/orders/[number]: back link "Wróć do zamówień" restoring the list filters via a back param accepted only as a path starting with /admin/orders; heading "Zamówienie {number}"; data list (number, date, status, e-mail, Klient "Konto"/"Gość", shipping address, invoice when present); section "Zmień status"; items and summary; status history; unknown number 404; own loading.tsx and error.tsx ("Nie udało się wczytać zamówienia.").
- Status history in the panel shows status, time and author (e-mail or "System" when no author); the customer view stays without author.
- changeOrderStatusAction({ orderId, toStatus }) in features/admin/actions: requireRole(["ADMIN"]), zod, changeStatus with changedById of the admin, revalidatePath of the list and details; new error texts UNAUTHORIZED "Sesja wygasła. Zaloguj się ponownie.", FORBIDDEN "Nie masz uprawnień do tej operacji."; unknown id stays the unexpected error.
- One button per allowed transition (new allowedTransitions(from) export from features/orders/transitions.ts); terminal statuses show "Brak dostępnych zmian statusu"; cancelling needs confirmation in an AlertDialog ("Anulować zamówienie {number}? Zamówione produkty wrócą na stan." with "Anuluj zamówienie" and "Wróć"); success toast "Status zmieniony" and refresh; error toast with the error message and refresh; no reason field.
- Tests: unit allowedTransitions; integration of the action (guest UNAUTHORIZED, customer FORBIDDEN without change, admin change with author, cancel restores stock) and of the history with author; component test that cancel opens the confirmation and only "Anuluj zamówienie" calls the action; E2E "admin processes order": own order via guest checkout, admin searches it and moves PAID -> W realizacji -> Wysłane -> Dostarczone, history shows three entries with the admin e-mail, no status buttons at the end.
