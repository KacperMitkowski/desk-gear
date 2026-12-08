# Account order details

Issue #49, phase P2: the order details page at /account/orders/<orderNumber>.

## Goal

A logged-in customer cannot see the details of their own order: items, address, invoice data and status history. The order list from phase P1 already links each row to a details address, but that address returns 404, so the customer has no way to check what they ordered and how the order progressed.

## Requirements

- R1: A logged-in customer opening /account/orders/<orderNumber> for an order assigned to their account sees the order details page. [CHANGED - was: the list rows link to the details address, which returns 404 because no route exists for it]
- R2: Access is decided only by the logged-in user's id, never by the guest order cookie; an order of another user, a guest order (no user assigned) and a non-existent order number all give the standard global 404 page, so the response does not reveal whether the order exists.
- R3: When the page finds no user id in the session, it falls back to a redirect to the login page, as the order list page does; the protection of the account pages for guests stays the main guard (D9).
- R4: The page shows, top to bottom: a link "Wróć do zamówień" to the order list page 1; the heading "Zamówienie {orderNumber}"; the order data list (R5); section "Zamówione produkty" (R7); section "Podsumowanie" (R8); section "Historia statusów" (R9) last.
- R5: The order data list contains, in this order: "Numer zamówienia"; "Data złożenia" with the order creation time as dd.MM.yyyy, HH:mm in the Europe/Warsaw time zone; "Status" with the Polish status label; "E-mail"; "Adres dostawy" with the shipping address, postal code and city as "{postalCode} {city}"; "Faktura" with "NIP: {vatId}" and the billing address, only when the order has an invoice.
- R6: The browser tab title is the same text as the heading, "Zamówienie {orderNumber}".
- R7: Section "Zamówione produkty" lists each item with its name, its variant attributes, "Ilość: {quantity}" and "{price} / szt.".
- R8: Section "Podsumowanie" shows "Wartość produktów", "Dostawa: {method}" and "Razem"; {method} is the Polish label of the shipping method, or the raw stored value when no label exists for it (e.g. the lowercase "courier" of the seed orders).
- R9: Section "Historia statusów" is an ordered list of the order's status changes, oldest first; each entry shows the Polish label of the new status and the change time in the format of R5; no reason and no author are shown.
- R10: An order with no status changes (e.g. the seed orders) shows the text "Brak historii statusów" in section "Historia statusów".
- R11: Seed orders whose address lacks the full name are shown the same way the thank-you page shows them; the seed data is not fixed (assumed, not decided).
- R12: When loading the order fails, the page shows the message "Nie udało się wczytać zamówienia." as an alert with a "Spróbuj ponownie" button that retries the load.
- R13: While the order loads, a skeleton shaped like the details page is shown.
- R14: Every text the details page shares with the thank-you page reads exactly as on the thank-you page (D4).

## Out of scope

- Cancelling an order by the customer.
- Guest orders in the account history.
- Fixing the seed orders (missing full name, lowercase "courier").
- Showing the creation time or the status history on the thank-you page.

## Must not change

- The thank-you page renders identical output and its integration tests stay unchanged and green.
- The integration test of the order view invoice keeps passing.
- The /account/orders list (P1) and its tests.
- The protection of /admin.

## Decisions

- D1: The existing order view read by order number is extended with the creation time and the status history (each entry: new status and change time, oldest first), read in the same query; access stays the existing viewer check. The thank-you page receives the new fields and does not display them. Rejected: a separate read of the history called by the details page after the viewer check. Reason: one query and the existing access check.
- D2: The shipping address, the invoice entry, the items list and the summary are extracted from the thank-you page into shared presentational order components used by both the thank-you page and the details page.
- D3: The labels used by the shared components and the shared data list entries (order number, status, e-mail, shipping address, invoice, VAT id, postal/city line, items, summary, shipping method names) move from the checkout thank-you texts to an order details text group in the orders texts; the thank-you text group keeps only its meta title, title and "continue shopping" text; rendered texts stay the same. Rejected: keeping the keys in the thank-you group and using them from the account page. Reason: the labels describe an order, not checkout, and are shared by two pages.
- D4: The details page uses the thank-you page texts for the shared parts; the only new texts are "Data złożenia", "Historia statusów", "Brak historii statusów", "Wróć do zamówień", "Zamówienie {orderNumber}" and the message of R12. Rejected: own headings "Pozycje" and "Numer" with components taking texts from outside.
- D5: A missing or inaccessible order uses the global 404 page (R2). Rejected: an own not-found page with "Nie znaleziono zamówienia" and a back link. Reason: same as the thank-you page, no new page, the response does not reveal whether the order exists.
- D6: Layout mirrors the thank-you page with the history last (R4); container and heading styles are those of the order list page (same as the thank-you page). Rejected: the history section right below the data list, before the items. Reason: mirrors the thank-you page structure; the history is supplementary.
- D7: The details page has its own error boundary (R12) and its own loading skeleton (R13). Rejected: only an own skeleton, with errors caught by the list's error boundary. Reason: the list error text is plural and the list skeleton is table-shaped.
- D8: Tests are integration and component tests only (see Tests). Rejected: an extra E2E scenario.
- D9: A session without a user id redirects to the login page (R3). Rejected: a 404, as for a foreign order. Reason: consistent behaviour of both account pages.

## Constraints

- No migration: the status changes are already recorded on every status change; real orders have 2 entries (PENDING, PAID), the 8 seed orders have none.

## Tests

Integration tests at the page level against the real database, with the session mocked, cover R2 (404 for another user's order and for a missing order, asserted by the not-found digest), R9 and the invoice entry of R5; they use order numbers DG-9003-_, as DG-9001-_ and DG-9002-\* belong to existing tests. A component test of the status history covers R9 and R10. No E2E.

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
