# Outcome: Admin dashboard numbers (issue #51), phase P2

Issue: #51

## Summary

Delivered: the administrator sees on /admin the tiles "Zamówienia dziś" and "Zamówienia w tym tygodniu" counted from the Europe/Warsaw day and week start, DST-safe (R1-R4); one tile per order status in enum order, 0 for an empty status (R5-R7); the section "Niski stan magazynowy" with the count and up to 10 variants of active products with stock <= 5, sorted by stock then name, plus the empty-state text (R8-R11); a dashboard-shaped skeleton while loading (R12); an error view with a retry button (R13); data computed fresh on every request (R14). Tests: PASS.
Not delivered: none
Spec drift: none
Next: nothing. One minor leftover: tests/integration/admin-dashboard.integration.test.ts (around line 128, `before[index].count`) has a tsc TS2532 error under noUncheckedIndexedAccess, left alone in T3.

## Tasks

- T1 - Show orders today and this week on the admin dashboard: done a161770
- T2 - Show the order count of every status on the admin dashboard: done 430c696
- T3 - Show low-stock variants of active products on the dashboard: done 7a8ca25
- T4 - Show a dashboard-shaped skeleton while /admin loads: done d729f3d
- T5 - Show an error view with retry when the dashboard fails: done c70dde0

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

### P2 - Liczby na dashboardzie (built)

- Orders today and this week in Europe/Warsaw: today from 00:00 today to now, this week from Monday 00:00 to now; all statuses counted. Sections "Zamówienia dziś", "Zamówienia w tym tygodniu".
- Section "Zamówienia według statusu": tiles for all 6 statuses in enum order (PENDING, PAID, PROCESSING, SHIPPED, DELIVERED, CANCELLED) with Polish labels from orders.statuses and the count of all orders in that status; 0 shown for a status without orders.
- Section "Niski stan magazynowy": variants of active products (Product.isActive) with ProductVariant.stockQuantity <= 5 (including 0), threshold a constant in code; shows their count and a list of up to 10 variants sorted by stock ascending, then by product name; each entry: product name, variant attributes, stock. Empty state text "Wszystkie warianty mają wystarczający stan".
- app/admin/loading.tsx with a dashboard-shaped skeleton; app/admin/error.tsx with "Nie udało się wczytać danych panelu." and a "Spróbuj ponownie" button calling unstable_retry.
- Tests: integration tests that the numbers match the database (today/week windows, statuses, low stock).
