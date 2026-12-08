# Admin panel access (issue #51), phase P1 - Ochrona i szkielet panelu

Role-based protection of every /admin path and the skeleton of the admin panel: layout, navigation and an empty dashboard page.

## Goal

The shop has no back office: an administrator has nowhere to manage products and orders. Issue #51 starts the admin panel with access protection, a layout and a dashboard, and it blocks #52 (admin products) and #53 (admin orders). This run builds phase P1 only (protection and panel skeleton); P2 is a later run (see Phases).

## Requirements

- R1: A guest opening any /admin path, with or without a query, is redirected to `/login?callbackUrl=<original path and query>` with a relative callbackUrl that passes isSafeRedirectPath, so after login the admin returns to that /admin page. [CHANGED - was: a guest on /admin is redirected to /login with an absolute callbackUrl (the full request URL), which isSafeRedirectPath rejects, so after login an admin lands on / instead of the panel]
- R2: A logged-in user whose role is not ADMIN opening any /admin path gets the shop's global not-found page with HTTP status 404, served before the page renders. [CHANGED - was: any logged-in user passes the /admin protection, with no role check]
- R3: A logged-in user with role ADMIN opening any /admin path passes the protection of R1 and R2.
- R4: The panel layout re-checks access on the server for every /admin page: a session with no user id redirects to `/login?callbackUrl=<the requested /admin path>` (relative, encoded); a session whose role is not ADMIN gets the not-found response of R2; an ADMIN session renders the panel.
- R5: The session user carries id and role wherever access is checked, both in the request protection of R1-R3 and on the server (R4). [CHANGED - was: only the server-side session carries id and role; the request protection sees only name, email and image]
- R6: The panel is shown under the shop header and footer, with a side navigation next to the content holding the links "Dashboard" (/admin), "Produkty" (/admin/products) and "Zamówienia" (/admin/orders).
- R7: The navigation of R6 is a side navigation from 768 px screen width up (Tailwind md breakpoint); below 768 px it becomes a horizontal bar above the content (D10).
- R8: The link of the active section is highlighted and has `aria-current="page"`.
- R9: "Produkty" and "Zamówienia" lead to the 404 page until #52 and #53 add those pages.
- R10: The page /admin shows the heading "Panel administracyjny", which is also the browser tab title, and shows no numbers.
- R11: For a session with role ADMIN the user menu in the shop header shows an item "Panel" (the existing nav.dashboard text) linking to /admin (ROUTES.ADMIN); a user without role ADMIN does not see this item.
- R12: The admin feature's CLAUDE.md states the rule: every Server Action of the panel starts with `await requireRole(["ADMIN"])` inside toActionResult. #51 adds no Server Action.

## Out of scope

- Managing users and roles from the UI; charts (excluded by the issue).
- Everything of phase P2 (see Phases).
- The admin products and orders pages (#52, #53).
- Any admin Server Action, and proving that panel Server Actions reject calls without role ADMIN: the action tests of #52 and #53 prove that issue criterion (D8).
- Restructuring the root layout or moving shop routes into a route group (D4).
- The products error page's use of reset.

## Must not change

- /account protection and its relative callbackUrl.
- The login callbackUrl flow and isSafeRedirectPath.
- The Node-runtime auth configuration: credentials authorize and the Prisma adapter.
- Public pages, untouched by the request protection.
- The existing user menu items: email label, disabled "Profil", "Zamówienia" link to /account/orders, separator and logout.

## Decisions

- D1: The role is checked twice: in the request protection for every /admin request (R2), and again on the server in the panel layout (R4) as defence in depth. To make R2 possible, the jwt and session callbacks that set id and role move into the edge-safe auth configuration (they do not touch the database), and the Node configuration keeps using them (R5). Rejected: the request protection checks only login, and the role is checked only in the panel layout and in Server Actions. Reason: every /admin request is stopped before rendering, with a second check on the server.
- D2: A guest is sent to login with a relative callbackUrl of the original path and query (R1), the same way /account works. Rejected: redirect to /login without callbackUrl. Reason: fixes the post-login landing on /.
- D3: A non-admin gets 404 from the global not-found page (R2, R4). Rejected: 403 via forbidden() with experimental authInterrupts and a new "Brak dostępu" forbidden page. Reason: does not reveal that the panel exists; same behaviour as a foreign order in #49.
- D4: The panel stays under the shop header and footer (R6). Rejected: a separate panel look without the shop header via a shop route group with its own layout. Reason: that restructuring would touch every shop route and the page imports in tests.
- D5: All three navigation links exist from P1, with "Produkty" and "Zamówienia" leading to 404 until built (R9). Rejected: only "Dashboard" now, the other links added with #52 and #53. Reason: the navigation is complete from the start, like the order details link in #49 P1.
- D6: Panel texts live in a new admin message namespace registered with the other namespaces of the custom t(key, params) i18n; navigation link texts are "Dashboard", "Produkty", "Zamówienia". Rejected: navigation link "Panel" instead of "Dashboard" (from the existing nav.dashboard). Reason: own namespace for the panel; "Dashboard" matches the issue's navigation naming.
- D7: The user menu offers the admin an entry to the panel (R11), with the header passing the role to the menu. Rejected: no menu item, the admin types /admin. Reason: the admin reaches the panel without typing the URL.
- D8: No Server Action and no wrapper in #51; the rule of R12 is documented instead. Rejected: an adminAction(fn) wrapper combining toActionResult and requireRole(["ADMIN"]) with a rejection test. Reason: no admin action exists yet; a wrapper now would be an abstraction with no caller.
- D9: P1 is covered by unit, integration, component and E2E tests (see Tests). Rejected: no E2E. Reason: the issue requires role-based access tests (integration) and an E2E of admin login to the dashboard.
- D10: The navigation switches between side navigation and horizontal bar at the md breakpoint, 768 px (R7). Rejected: lg (1024 px).
- D11: A role change takes effect only after re-login, because the role lives in the session token (JWT), and this is accepted for the panel. Rejected: checking the role in the database on every panel request (larger scope, not possible in the request protection on the edge). Reason: consistent with the documented JWT session behaviour, and managing roles from the UI is out of scope.

## Tests

- Unit: the request protection's authorization decision for R1-R3 (guest on /admin and on an /admin sub-path with a query, non-admin, admin) and the unchanged /account and public-path behaviour; the jwt and session callbacks carrying id and role (R5). The existing /admin case, which expects any logged-in user to pass, changes to the role-aware behaviour.
- Integration: the panel layout and the /admin page rendered with a mocked session against the real database, as in the account orders tests: guest redirect, customer not-found, admin rendering "Panel administracyjny" and the navigation (R4, R6, R10).
- Component: the user menu shows "Panel" only for ADMIN (R11).
- E2E (Playwright): the admin opens /admin, is sent to login, logs in with the seeded admin credentials and returns to the panel (R1).

## Phases

Shared by the phases:

- Panel texts in i18n/pl/admin/admin.json registered in i18n/messages.ts.
- ROUTES.ADMIN ("/admin", already in lib/routes.ts).
- Panel code in features/admin.

### P1 - Ochrona i szkielet panelu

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
