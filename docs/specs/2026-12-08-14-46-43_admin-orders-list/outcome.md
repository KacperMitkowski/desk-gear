# Outcome: Admin orders list at /admin/orders with filters, search and paging (issue #53, P1)

Issue: #53

## Summary

Delivered: The administrator can open /admin/orders (the "Zamówienia" nav link no longer answers 404) and sees a paged table of all orders, newest first, 20 per page, with the page beyond the last redirecting (R1-R5). The list can be filtered by status (R6), by "Od"/"Do" dates counted as whole Warsaw days (R7, R17, R18) and searched by number or e-mail with a 300 ms debounce (R8). All filters live in the URL, combine with AND, return to page 1 and are cleared by "Wyczyść filtry" (R9-R11). The page has the empty states (R12, R13), a list-shaped skeleton (R14) and an error state with retry (R15). ARCHITECTURE.md §3.4 now says admin lists are server tables without TanStack Table (R16).
Not delivered: none
Spec drift: none
Next: nothing blocking (6/6 tasks done, tests PASS). One Minor finding from the final review is left standing: ARCHITECTURE.md:3090 still lists "Admin: lista produktów (TanStack Table) + CRUD" in the phase checklist, against the rewritten §3.4 and §10.4. Phase P2 (order details and status change) is the next run.

## Tasks

- T1 - Show all orders in a paged table at /admin/orders: done d74eb6b
- T2 - Show a list-shaped skeleton while the orders list loads: done 152fa68
- T3 - Show an error state with retry when the orders list fails: done 7c50c62
- T4 - Filter the orders list by status: done 6436a5d
- T5 - Filter the orders list by "Od" and "Do" dates: done a21745b
- T6 - Search orders by number or e-mail: done d77081b

## Notes

### Close

- final review | Minor | ARCHITECTURE.md:3090 | The phase checklist still plans TanStack Table for an admin list, against the rewritten §3.4 (line 363) and §10.4 row (line 1926), which now say admin lists are server tables without TanStack Table (R16, D1): "- [ ] Admin: lista produktów (TanStack Table) + CRUD"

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
- Tests: unit allowedTransitions; integration of the action (guest UNAUTHORIZED, customer FORBIDDEN without change, admin change with author, cancel restores stock) and of the history with author; component test that cancel opens the confirmation and only "Anuluj zamówienie" calls the action; E2E "admin processes order": own order via guest checkout, admin searches it and moves PAID -> W realizacji -> Wysłane -> Dostarczone, history shows three entries with the admin e-mail, no status buttons at the end.
