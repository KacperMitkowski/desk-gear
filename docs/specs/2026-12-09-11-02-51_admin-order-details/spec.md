# Admin: order details and status change (issue #53, phase P2)

The administrator opens an order from the panel list and moves it through its statuses.

## Goal

Issue #53 "Admin: zamówienia, lista + szczegóły + zmiana statusu". Phase P1 (the panel order list) is built, but the administrator still cannot open an order (the order number links of the list answer 404) nor move an order through its statuses, so orders cannot be processed from the panel. This run builds phase P2 only.

## Requirements

- R1: The order details page of the panel opens for an existing order number. [CHANGED - was: the number links of the panel order list answer 404]
- R2: An unknown order number answers 404.
- R3: The details page shows, top to bottom: back link "Wróć do zamówień"; heading "Zamówienie {number}"; data list (number, date, status label, e-mail, "Klient", shipping address, invoice when present); section "Zmień status"; items and summary; status history.
- R4: "Klient" shows "Konto" when the order has a user account and "Gość" otherwise.
- R5: Each order number link in the panel list carries the list's current address (filters and page) as an encoded `back` parameter; with no filter set and page 1 the link has no `back`. [CHANGED - was: each number link points to the details address with no query]
- R6: "Wróć do zamówień" links to the `back` address when it is exactly the list path or starts with the list path followed by `?`, and is a safe internal path (starts with "/", not "//" or "/\", no control characters, valid percent-encoding); any other value, or none, links to the unfiltered list.
- R7: The browser tab title is "Zamówienie {number}" without "| DeskGear"; the page sits in the panel content area next to the panel nav, without the customer account page's outer max-width container; the data list is at most 65ch wide.
- R8: The page has no loading skeleton of its own (a loading.tsx above or at [number] would stream the page, so an unknown number would answer HTTP 200 instead of 404); when loading fails it shows "Nie udało się wczytać zamówienia." with "Spróbuj ponownie", which retries loading.
- R9: The panel status history shows for each entry the status label, the time (Europe/Warsaw, dd.MM.yyyy, HH:mm) and the author: the author's e-mail, or "System" when the entry has no author (including the PENDING -> PAID entry written at checkout and entries whose author was deleted).
- R10: When an order has no status history entries (e.g. the seed orders ORD-000001..ORD-000008), the panel's status history section keeps its heading "Historia statusów" and shows "Brak historii statusów", the same texts as the customer view.
- R11: The section "Zmień status" shows one button per transition allowed from the current status (PENDING -> PAID, CANCELLED; PAID -> PROCESSING, CANCELLED; PROCESSING -> SHIPPED, CANCELLED; SHIPPED -> DELIVERED), labelled with the target status label: "Opłacone" (PAID), "W realizacji" (PROCESSING), "Wysłane" (SHIPPED), "Dostarczone" (DELIVERED); the transition to CANCELLED is the button "Anuluj zamówienie", destructive variant, placed last.
- R12: For a terminal status (DELIVERED, CANCELLED) the section shows "Brak dostępnych zmian statusu" and no buttons.
- R13: The section has no reason field.
- R14: "Anuluj zamówienie" opens a confirmation "Anulować zamówienie {number}? Zamówione produkty wrócą na stan." with buttons "Anuluj zamówienie" and "Wróć"; focus starts on "Wróć"; Escape and "Wróć" close it without changing the status; only the confirming "Anuluj zamówienie" changes the status.
- R15: While a status change runs, every button of the section is disabled and the clicked one shows a spinner.
- R16: A successful change shows the toast "Status zmieniony" and refreshes the page; the panel list and the details page show the new status.
- R17: A status change by an administrator writes a status history entry with that administrator as author.
- R18: Cancelling returns the quantities of the ordered variants to stock, in the same transaction as the status change.
- R19: Only role ADMIN can change a status: without a session the change is rejected with "Sesja wygasła. Zaloguj się ponownie.", with another role with "Nie masz uprawnień do tej operacji."; in both cases the status stays unchanged.
- R20: A disallowed transition, or a status changed concurrently in the meantime, is rejected with "Ta zmiana statusu zamówienia jest niedozwolona"; an unknown order id is an unexpected error.
- R21: On error a toast shows: for a business or auth error its translated message; for an unexpected (server) error "Wystąpił nieoczekiwany błąd" with the description "ID błędu: {traceId}"; for an exception thrown in the browser (e.g. no network) "Wystąpił nieoczekiwany błąd" without an error id; after every error the page refreshes.
- R22: The seed orders ORD-000001..ORD-000008 have shipping address full name "Administrator DeskGear", country "Polska" and shipping method "COURIER", both when created and when the seed re-runs over existing ones. [CHANGED - was: shipping address without full name, country "PL", shipping method "courier", shown as an empty name line and raw "courier"]

## Out of scope

- Returns and complaints.
- Editing order items.
- A reason for a status change.
- The author in the customer's status history (account order details, thank-you page).
- The guest checkout steps of the user journey e2e spec, which keeps its own copy.
- The view components showing shipping address and shipping method.

## Must not change

- The customer account order details page and the checkout thank-you page, their order read path and their status history component with its tests.
- Status change behaviour (transitions, concurrency guard, stock return on cancel) and its integration tests.
- The panel order list, its filters and tests.
- The panel access protection: no user -> login redirect, non-ADMIN -> 404.
- The existing e2e specs; the checkout spec still passes after its steps move to the shared helper (D5).

## Decisions

- D1: The list passes its address to the details page in a `back` parameter, validated as in R6. Rejected: no `back` parameter, and browser history back with fallback to the list, which breaks on a directly opened link and in new tabs.
- D2: The panel reads order details through its own read path returning, per history entry, the author's e-mail (none for system entries or a deleted author), and has its own status history component; the customer read path and its status history stay as they are. Rejected: the shared read path always fetching the author and the shared history component getting an author switch, which would change the customer read path.
- D3: Transition buttons are labelled with the target status label (R11). Rejected: verb labels ("Oznacz jako opłacone", "Przekaż do realizacji", ...).
- D4: Unexpected error toasts carry the error id as in the cart (R21). Rejected: the same without the error id.
- D5: The guest checkout steps move to a shared e2e helper that places a guest order and returns its number read from the thank-you URL (/checkout/<order number>/thank-you); the checkout spec and the new admin orders spec use it. Rejected: a private copy of the checkout steps in the new spec.
- D6: The confirmation uses the shadcn alert-dialog, generated on the existing radix-ui dependency, inside a panel component. Rejected: a custom reusable confirmation modal written directly on radix-ui for reuse in #52.
- D7: "Zmień status" stands below the data list and before the items (R3, R7). Rejected: "Zmień status" in a right column next to the data list from lg.
- D8: The seed data is fixed (R22) and the view components stay unchanged. Rejected: leaving seed data as is.
- D9: An empty panel status history keeps its section with the customer view's texts (R10). Rejected: hiding the history section when it is empty.

## Contracts

Details address with the optional back parameter:

```
/admin/orders/<number>?back=<encoded /admin/orders address with its filters and page>
```

Admin server action:

```
changeOrderStatusAction({ orderId: <order uuid>, toStatus: <OrderStatus> })
```

New error texts: UNAUTHORIZED "Sesja wygasła. Zaloguj się ponownie.", FORBIDDEN "Nie masz uprawnień do tej operacji.".

## Constraints

- Every admin action first requires role ADMIN inside the common action-result mapping, and its tests prove a non-admin is rejected.
- Generated shadcn ui components are not edited by hand; no new dependency.
- The action revalidates the panel list and the details page.

## Tests

- Unit: allowed transitions per status.
- Integration against the real database: the action (guest UNAUTHORIZED and customer FORBIDDEN with status unchanged, admin change writes a history entry with the admin as author, cancel restores stock) and the panel details history with author. They run on the shared seeded database: assert own data or deltas, never absolute counts.
- Component: "Anuluj zamówienie" opens the confirmation and only the confirming "Anuluj zamówienie" calls the action.
- E2E "admin processes order", the phase gate, green in CI (fresh migrated and seeded database): own order via guest checkout (D5), the seeded admin logs in, searches it on the list, opens it and moves it PAID -> W realizacji -> Wysłane -> Dostarczone; history shows three entries with the admin e-mail; no status buttons at the end.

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

- /admin/orders/[number]: back link "Wróć do zamówień" restoring the list filters via a back param accepted only as a path starting with /admin/orders; heading "Zamówienie {number}"; data list (number, date, status, e-mail, Klient "Konto"/"Gość", shipping address, invoice when present); section "Zmień status"; items and summary; status history; unknown number answers HTTP 404; no loading.tsx of its own, own error.tsx ("Nie udało się wczytać zamówienia.").
- Status history in the panel shows status, time and author (e-mail or "System" when no author); the customer view stays without author.
- changeOrderStatusAction({ orderId, toStatus }) in features/admin/actions: requireRole(["ADMIN"]), zod, changeStatus with changedById of the admin, revalidatePath of the list and details; new error texts UNAUTHORIZED "Sesja wygasła. Zaloguj się ponownie.", FORBIDDEN "Nie masz uprawnień do tej operacji."; unknown id stays the unexpected error.
- One button per allowed transition (new allowedTransitions(from) export from features/orders/transitions.ts); terminal statuses show "Brak dostępnych zmian statusu"; cancelling needs confirmation in an AlertDialog ("Anulować zamówienie {number}? Zamówione produkty wrócą na stan." with "Anuluj zamówienie" and "Wróć"); success toast "Status zmieniony" and refresh; error toast with the error message and refresh; no reason field.
- Tests: unit allowedTransitions; integration of the action (guest UNAUTHORIZED, customer FORBIDDEN without change, admin change with author, cancel restores stock) and of the details history with author; component test that cancel opens the confirmation and only "Anuluj zamówienie" calls the action; E2E "admin processes order": own order via guest checkout, admin searches it and moves PAID -> W realizacji -> Wysłane -> Dostarczone, history shows three entries with the admin e-mail, no status buttons at the end.
