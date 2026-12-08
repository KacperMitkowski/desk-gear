# Admin dashboard numbers (issue #51), phase P2 - Liczby na dashboardzie

The admin dashboard at /admin shows order counts and low-stock variants. This run builds phase P2 only; P1 is already built (see ## Phases).

## Goal

The administrator already has a protected panel at /admin, but its dashboard shows no data. Issue #51 asks for basic numbers: orders today and this week, orders by status, and products with low stock. The issue is accepted for this phase when the dashboard shows numbers that match the database.

## Requirements

- R1: The /admin page keeps the h1 and tab title "Panel administracyjny". Below the h1 it shows the sections of R2-R9, top to bottom: (1) two tiles side by side, "Zamówienia dziś" and "Zamówienia w tym tygodniu", each with a large number; (2) the section "Zamówienia według statusu"; (3) the section "Niski stan magazynowy". [CHANGED - was: the page renders only the h1 "Panel administracyjny" and shows no data]
- R2: The tile "Zamówienia dziś" shows the number of orders whose createdAt is from today 00:00 Europe/Warsaw (inclusive) up to now. Orders in every status count, PENDING and CANCELLED included.
- R3: The tile "Zamówienia w tym tygodniu" shows the number of orders whose createdAt is from Monday 00:00 Europe/Warsaw of the current week (inclusive) up to now. Orders in every status count, PENDING and CANCELLED included.
- R4: The start of the day (R2) and of the week (R3) are correct across the summer/winter time change, when Europe/Warsaw switches between UTC+1 and UTC+2.
- R5: The section "Zamówienia według statusu" shows one tile for each of the 6 order statuses, in enum order: PENDING, PAID, PROCESSING, SHIPPED, DELIVERED, CANCELLED. Each tile shows the status's existing Polish label from orders.statuses.<STATUS> (e.g. PENDING "Oczekuje na płatność") and the number of all orders in that status, with no time window.
- R6: A status that has no orders still has its tile, and the tile shows 0.
- R7: The tiles of R5 sit in a grid of 2 columns below the md breakpoint, 3 columns from md (768 px) and 6 columns from lg (1024 px).
- R8: A low-stock variant is a product variant whose stockQuantity is <= 5 (0 included) and whose product is active (Product.isActive = true). The header of the section "Niski stan magazynowy" shows the number of all such variants as "Liczba wariantów: {count}", with no plural inflection.
- R9: Under the header, the section lists at most 10 low-stock variants, sorted by stockQuantity ascending and then by product name ascending.
- R10: Each list entry shows the product name; under it, the variant attributes in the same text the cart and orders show (e.g. "Układ: TKL · Przełącznik: Brown · Kolor: Czarny"); and on the right "Stan: {liczba}". The entry is not a link.
- R11: When there is no low-stock variant, the section shows "Wszystkie warianty mają wystarczający stan" in place of the list.
- R12: While the dashboard data loads, /admin shows a skeleton shaped like the dashboard, as the account orders page's loading view mirrors its page.
- R13: When loading the dashboard data fails, /admin shows, as role="alert", "Nie udało się wczytać danych panelu." and a button "Spróbuj ponownie" that retries through the Next 16 unstable_retry prop, as the account orders page's error view does.
- R14: The dashboard data is computed fresh on every request to /admin and is never cached.

## Out of scope

- Charts.
- Managing users and roles from the UI.
- Admin product pages, and links from the low-stock list to them (issue #52).

## Must not change

- Everything phase P1 built (see ## Phases).
- The output of the variant attributes formatter in the cart, checkout and orders.
- The existing date formatting (formatDate, formatDateTime).

## Decisions

- D1: R2 and R3 count orders in every status, in windows that start at the day or week start in Europe/Warsaw. Rejected: excluding PENDING and CANCELLED; rolling windows of the last 24 hours and the last 7 days.
- D2: R5 shows all 6 status tiles, including those with 0. Rejected: only statuses with at least one order.
- D3: Low stock is a threshold of <= 5 with both a count and a list (R8, R9). Rejected: a threshold of <= 3; a count without a list.
- D4: A list entry shows the variant attributes through the existing formatter, so the text is the same as in the cart and orders (R10). Rejected: also showing the variant SKU.
- D5: The count header has no plural inflection (R8), because the translation function only replaces {param} placeholders and has no plural support. Rejected: Intl.PluralRules("pl-PL") with one/few/many keys ("1 wariant", "2 warianty", "5 wariantów").
- D6: The dashboard layout of R1 and R7, with tiles built from the existing Card component. Rejected: low stock as a table with the columns Produkt, Wariant, Stan.
- D7: The dashboard queries and the assembly of the dashboard data live in the admin feature, and the /admin page reads them as an async server component without a Server Action, because only the panel uses these queries. Rejected: new functions in the orders and products repositories.
- D8: The day and week starts of R2-R4 come from new helpers built on Intl only, since the project has no date library and no such helper. The dashboard data takes the current time as an input (default: the current time), so tests can pass a fixed time. Rejected: adding date-fns-tz.
- D9: R14, because the numbers are then always current; the layout reads the session, so the page is dynamic anyway, and the queries are light (index on status, createdAt). Rejected: caching the data for 60 seconds.

## Constraints

- The low-stock threshold 5 (R8) is a constant in code.
- All new dashboard texts live in the admin translations: "Zamówienia dziś", "Zamówienia w tym tygodniu", "Zamówienia według statusu", "Niski stan magazynowy", "Liczba wariantów: {count}", "Stan: {count}" (rendered "Stan: {liczba}"), "Wszystkie warianty mają wystarczający stan", "Nie udało się wczytać danych panelu.", "Spróbuj ponownie". Status labels reuse orders.statuses.\*.
- Integration tests run against the real shared database, which the seed fills with 8 orders created at seed run time and variants with random stock 0-50; tests must not depend on that data.

## Tests

Integration tests against the real database prove that the numbers match it. Time windows (R2-R4): a fixed now far in the past (e.g. in 2020), with orders created with an explicit createdAt inside today and this week, just before the day start and just before the week start (Monday 00:00), including a case across a summer/winter time change, so seed orders fall outside the windows and counts are exact. Statuses and low stock (R5, R6, R8): the delta of the counts before and after inserting test data. Low-stock list (R9): a test variant with stock 0 appears in the list, and the list is sorted by stock ascending, then by product name. Rejected: unit tests of the dashboard data with a mocked repository plus only one integration render test.

## Phases

Shared by the phases:

- Panel texts in i18n/pl/admin/admin.json registered in i18n/messages.ts.
- ROUTES.ADMIN ("/admin", already in lib/routes.ts).
- Panel code in features/admin.

### P1 - Ochrona i szkielet panelu (built)

- jwt and session callbacks moved to the edge-safe lib/auth/auth.config.ts so the proxy sees the role.
- Proxy for /admin/\*\*: guest -> /login?callbackUrl=<path and query> (relative); logged-in non-admin -> 404 (global not-found); admin passes.
- app/admin/layout.tsx re-checks server-side with auth(): no session -> login redirect with callbackUrl; non-admin -> notFound().
- Side navigation "Dashboard", "Produkty", "Zamówienia" (/admin, /admin/products, /admin/orders) with the active section highlighted and aria-current="page"; horizontal bar on narrow screens; panel stays under the shop header and footer; Produkty and Zamówienia 404 until #52/#53.
- Page /admin: heading and tab title "Panel administracyjny", no numbers yet.
- User menu item "Panel" (nav.dashboard) to /admin only for role ADMIN; header passes the role.
- features/admin/CLAUDE.md rule: every panel Server Action starts with await requireRole(["ADMIN"]) inside toActionResult; no action in #51.
- Tests: unit (authorized, jwt/session), integration (layout/page access by role), component (user menu "Panel"), E2E (admin login returns to the panel).

### P2 - Liczby na dashboardzie

- Orders today and this week in Europe/Warsaw: today from 00:00 today to now, this week from Monday 00:00 to now; all statuses counted. Sections "Zamówienia dziś", "Zamówienia w tym tygodniu".
- Section "Zamówienia według statusu": tiles for all 6 statuses in enum order (PENDING, PAID, PROCESSING, SHIPPED, DELIVERED, CANCELLED) with Polish labels from orders.statuses and the count of all orders in that status; 0 shown for a status without orders.
- Section "Niski stan magazynowy": variants of active products (Product.isActive) with ProductVariant.stockQuantity <= 5 (including 0), threshold a constant in code; shows their count and a list of up to 10 variants sorted by stock ascending, then by product name; each entry: product name, variant attributes, stock. Empty state text "Wszystkie warianty mają wystarczający stan".
- app/admin/loading.tsx with a dashboard-shaped skeleton; app/admin/error.tsx with "Nie udało się wczytać danych panelu." and a "Spróbuj ponownie" button calling unstable_retry.
- Tests: integration tests that the numbers match the database (today/week windows, statuses, low stock).
