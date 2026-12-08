# Outcome: Admin panel access P1: role protection and panel skeleton

Issue: #51

## Summary

Delivered: R1-R5 (a guest on /admin is sent to login with a relative callbackUrl; a non-admin gets 404; an admin passes; the panel layout re-checks on the server; id and role are in the edge-safe session). R6-R10 (admin panel under the shop header and footer, with the side navigation "Dashboard", "Produkty" and "Zamówienia", the active link marked with aria-current, and the page /admin titled "Panel administracyjny"). R11 (the "Panel" item in the user menu for ADMIN only). R12 (the rule in features/admin/CLAUDE.md). Tests are green, and the E2E covers the admin login round trip to the panel.
Not delivered: none
Spec drift: none
Next: P2 (dashboard numbers, loading and error pages) is a later run. The 404 for a non-admin is served by a rewrite to /404 in the proxy, and T1 did not check it in a running app, so confirm in manual QA or E2E that a CUSTOMER on /admin gets the not-found page with status 404. The test checkout-place-order-invoice.integration.test.ts timed out once in the full suite. It passes alone, the diff does not touch it, and it was left unchanged.

## Tasks

- T1 - Protect /admin by role in the request protection: done b234456
- T2 - Add the guarded admin panel with its dashboard page: done 40a22f8
- T3 - Add admin navigation with the active section highlighted: done 29d8702
- T4 - Show the "Panel" item in the user menu for admins: done 07c9170
- T5 - Prove the admin login round trip to the panel end to end: done e85df28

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
