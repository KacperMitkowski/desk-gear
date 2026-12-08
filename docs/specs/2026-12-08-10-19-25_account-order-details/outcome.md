# Outcome: Account order details

Issue: #49

## Summary

Delivered: a logged-in customer can open /account/orders/<orderNumber> for their own order and see the details page (R1, R2, R4, R5, R7, R8). The page also shows the status history, or "Brak historii statusów" when there is none (R9, R10). A failed load shows the retryable error (R12) and a loading skeleton is shown while it loads (R13). The thank-you page and the details page share extracted order components and texts (R14, R11). Facts: 5/5 tasks done, tests PASS.
Not delivered: none
Spec drift: R6 "The browser tab title is the same text as the heading, "Zamówienie {orderNumber}"" is false from outside. The build sets the tab title to "Zamówienie {orderNumber} | DeskGear", with the site suffix like the other pages (T2 notes).
Next: the final-review finding on the leftover features/checkout/components/thank-you-invoice-entry.test.tsx was fixed but not reviewed again. Its deletion was only staged in the working tree when the run ended, so it still has to be committed. Nothing else is left.

## Tasks

- T1 - Extract shared order components from the thank-you page: done beb906d
- T2 - Show a customer the details page of their own order: done a2e8c88
- T3 - Show the status history on the order details page: done 7e82399
- T4 - Show a retryable error when the order details fail to load: done c7eef37
- T5 - Show a loading skeleton for the order details page: done fb81d5a

## Notes

### Close

- final review | fixed, not reviewed again:
  - Critical | features/checkout/components/thank-you-invoice-entry.test.tsx:6 | Leftover | The build renamed features/checkout/components/thank-you-invoice-entry.tsx to features/orders/components/order-invoice-entry.tsx (changes.md: `R068 features/checkout/components/thank-you-invoice-entry.tsx features/orders/components/order-invoice-entry.tsx`), but the old test is still committed in HEAD and imports the deleted module, so the test suite fails on a missing import. Its deletion is only staged in the working tree (git status `D  features/checkout/components/thank-you-invoice-entry.test.tsx`), never committed; plan T1 lists it as `-features/checkout/components/thank-you-invoice-entry.test.tsx`. | Commit the deletion of features/checkout/components/thank-you-invoice-entry.test.tsx (its successor features/orders/components/order-invoice-entry.test.tsx already exists).
    HEAD:features/checkout/components/thank-you-invoice-entry.test.tsx:6: import { ThankYouInvoiceEntry } from "./thank-you-invoice-entry"
    HEAD:features/checkout/components/thank-you-invoice-entry.test.tsx:23: <ThankYouInvoiceEntry invoice={value} />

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

### P2 - Szczegóły zamówienia (built)

- Presentational components (address, items, summary, invoice) extracted from the thank-you page into features/orders/components; the thank-you page renders identical output and its integration tests stay unchanged.
- /account/orders/[orderNumber]: access through getOrderForViewer with only the user's userId (no guest cookie); a foreign or missing order gives 404.
- Content: number, created date-time, status, email, shipping address and method, invoice if present, items, summary.
- Status history from OrderStatusChange, oldest first: Polish toStatus and dd.MM.yyyy, HH:mm (Europe/Warsaw); no reason, no author; no entries -> text "Brak historii statusów".
- Back link "Wróć do zamówień" to list page 1; title "Zamówienie {numer}"; loading.tsx.
- Tests: integration (404 for foreign and missing, history, invoice), component test of the history. No E2E.
- Seed orders lack fullName and use lowercase "courier"; shown with the same raw-value fallback as the thank-you page; the seed is not fixed (assumed).
