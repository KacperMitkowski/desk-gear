# Outcome: Admin order details and status change (#53, P2)

Issue: #53

## Tasks

- T1 - Fix shipping data of the seed orders: done f13c185
- T2 - Move guest checkout e2e steps to a shared helper: done
- T3 - Show order details page in the admin panel: todo
- T4 - Add loading and error states to the order details page: todo
- T5 - Show status history with author on the details page: todo
- T6 - Keep list filters on the way back from order details: todo
- T7 - Add the admin action that changes an order status: todo
- T8 - Show status change buttons on the order details page: todo
- T9 - Confirm order cancellation in a dialog: todo
- T10 - Add the e2e "admin processes order": todo

## Phases

Shared by the phases:

- Routes ROUTES.ADMIN_ORDERS ("/admin/orders") and ROUTES.ADMIN_ORDER(number) in lib/routes.ts.
- Panel texts in i18n/pl/admin/admin.json (orders section); status labels from orders.statuses.
- Order queries and service in features/orders (repository, service); admin pages, components and the action in features/admin.
- Dates in Europe/Warsaw, formatted dd.MM.yyyy, HH:mm (formatDateTime).

### P1 - Lista zamówień w panelu (built)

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
- Tests: unit allowedTransitions; integration of the action (guest UNAUTHORIZED, customer FORBIDDEN without change, admin change with author, cancel restores stock) and of the details history with author; component test that cancel opens the confirmation and only "Anuluj zamówienie" calls the action; E2E "admin processes order": own order via guest checkout, admin searches it and moves PAID -> W realizacji -> Wysłane -> Dostarczone, history shows three entries with the admin e-mail, no status buttons at the end.
