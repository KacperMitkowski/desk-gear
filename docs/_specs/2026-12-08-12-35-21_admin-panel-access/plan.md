Invoke the viber:spec-implementor skill to implement this plan.

# Admin panel access P1: role protection and panel skeleton

Spec: docs/\_specs/2026-12-08-12-35-21_admin-panel-access/spec.md
Plan: C:/Users/Dell/.claude/plans/tidy-beaming-meadow-of-5a508089-fa1e-415d-86fd-5fb5f132f8c2.md
Issue: #51
ADR: .temp/viber/2026-12-08-12-35-21_admin-panel-access/adr/20261208124102-admin-role-check-edge-proxy.md

## Order

- Wave 1: T1, T4
- Wave 2: T2
- Wave 3: T3
- Wave 4: T5

## Tasks

### T1 - Protect /admin by role in the request protection

Delivers: A guest on any /admin path is sent to login with a relative callbackUrl, a logged-in non-admin gets the global 404, an admin passes with the requested /admin path and query handed to the server in the x-admin-path request header; /account and public paths behave as before.
Covers: R1, R2, R3, R4, R5, D1, D2, D3, D11
Files: lib/auth/auth.config.ts, lib/auth/auth.ts, lib/auth/auth.config.test.ts, ARCHITECTURE.md
Blocked-by: none
TDD: required
Tests: unit
Seam: authConfig.callbacks.jwt, authConfig.callbacks.session, authConfig.callbacks.authorized | lib/auth/auth.config.test.ts
Hard: security: the edge request protection now decides access by role from the JWT and must answer a non-admin with the global not-found page and status 404 (R2, D3) without touching the database.
Model: opus
DoD:

- The jwt callback of authConfig puts the signed-in user's id and role on the token, and the session callback of authConfig copies them onto session.user (R5).
- lib/auth/auth.ts no longer defines its own jwt and session callbacks and uses the ones from authConfig; its adapter and Credentials authorize are unchanged (no test).
- A guest on /admin and on an /admin sub-path with a query (e.g. /admin/orders?page=2) gets a redirect to /login whose callbackUrl is exactly that path and query and passes isSafeRedirectPath (R1).
- A logged-in user whose role is not ADMIN on /admin and on an /admin sub-path gets the global not-found response with HTTP status 404 (R2).
- A logged-in user with role ADMIN on /admin and on an /admin sub-path passes (R3); the existing "chroni /admin" case is replaced by these role-aware cases.
- On every /admin request it lets through, the request protection passes the requested path and query (e.g. /admin/orders?page=2) to the server in the request header x-admin-path, overwriting any value the client sent (R4).
- The existing /account guest redirect, /account pass for a logged-in user and public-path pass for a guest still hold.
- The auth.config.ts sample in ARCHITECTURE.md shows the role-aware /admin rule, the x-admin-path header and the jwt and session callbacks in the edge config (no test).
  Verify: npx vitest run --project=unit lib/auth/auth.config.test.ts => all tests pass, including the new jwt/session, role-aware /admin and x-admin-path cases

### T2 - Add the guarded admin panel with its dashboard page

Delivers: An admin opening /admin sees the page "Panel administracyjny" under the shop header and footer; the panel layout sends a session without user id to login and gives a non-admin the 404.
Covers: R4, R10, R12, D1, D3, D6, D8
Files: +app/admin/layout.tsx, +app/admin/page.tsx, +i18n/pl/admin/admin.json, i18n/messages.ts, +features/admin/CLAUDE.md, +tests/integration/admin-panel-access.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: AdminLayout and AdminPage rendered with a mocked session (vi.mock("@/lib/auth/auth")) and mocked request headers (vi.mock("next/headers")) | tests/integration/admin-panel-access.integration.test.ts
Hard: security: the server-side re-check (R4) is the defence-in-depth gate and builds the callbackUrl from the x-admin-path header, which it must accept only as a relative /admin path.
UI: saas-dashboards, typography, layout-spacing
Model: opus
DoD:

- With a session whose role is ADMIN, the admin layout with the /admin page renders the heading "Panel administracyjny" and shows no numbers (R10).
- With no session or a session without user id, the admin layout redirects to /login with callbackUrl set to the value of the x-admin-path request header, encoded; a missing header or one that is not a relative path starting with /admin and passing isSafeRedirectPath falls back to /admin (R4).
- With a session whose role is not ADMIN, the admin layout answers with notFound() (R4).
- The /admin page's metadata title is "Panel administracyjny" (R10) (no test).
- The panel texts come from a new admin namespace in i18n/pl/admin/admin.json registered in i18n/messages.ts and read via t(key, params) (D6) (no test).
- features/admin/CLAUDE.md states the rule of R12 and that #51 adds no Server Action (no test).
  Verify: npx vitest run --project=integration tests/integration/admin-panel-access.integration.test.ts => all tests pass (guest redirect with callbackUrl from x-admin-path, customer not-found, admin heading)

### T3 - Add admin navigation with the active section highlighted

Delivers: The panel shows the links "Dashboard", "Produkty" and "Zamówienia" as a side navigation from 768 px up and as a horizontal bar above the content below it, with the active section highlighted.
Covers: R6, R7, R8, R9, D4, D5, D6, D10
Files: +features/admin/components/admin-nav.tsx, +features/admin/components/admin-nav.test.tsx, app/admin/layout.tsx, i18n/pl/admin/admin.json, tests/integration/admin-panel-access.integration.test.ts
Blocked-by: T2
TDD: required
Tests: integration
Seam: AdminNav and AdminLayout rendered with an ADMIN session | features/admin/components/admin-nav.test.tsx, tests/integration/admin-panel-access.integration.test.ts
UI: saas-dashboards, mobile, accessibility, layout-spacing, components-states
Model: sonnet
DoD:

- AdminNav renders the links "Dashboard" to /admin, "Produkty" to /admin/products and "Zamówienia" to /admin/orders, their texts from the admin namespace (R6, D6).
- The link of the current section is highlighted and carries aria-current="page", the other links do not (R8): /admin marks only "Dashboard", /admin/products/... marks only "Produkty".
- The navigation is a horizontal bar above the content below the md breakpoint and a side navigation next to the content from md up (R7, D10) (no test).
- With an ADMIN session the admin layout renders the navigation next to the page content (R6).
- No page is created for /admin/products or /admin/orders, so those links answer the global 404 (R9, D5) (no test).
  Verify: npx vitest run --project=unit features/admin/components/admin-nav.test.tsx => all tests pass

### T4 - Show the "Panel" item in the user menu for admins

Delivers: An admin sees "Panel" in the header user menu leading to /admin; a user without role ADMIN does not see it.
Covers: R11, D7
Files: components/layout/site-header.tsx, components/layout/header-auth.tsx, components/layout/header-auth.test.tsx, components/layout/user-menu.tsx, components/layout/user-menu.test.tsx
Blocked-by: none
TDD: required
Tests: unit
Seam: UserMenu and HeaderAuth | components/layout/user-menu.test.tsx, components/layout/header-auth.test.tsx
UI: components-states, accessibility
Model: sonnet
DoD:

- UserMenu with role ADMIN shows a menuitem with the nav.dashboard text linking to ROUTES.ADMIN (R11).
- UserMenu with any other role or no role shows no such item, and the existing items stay as they are (R11).
- HeaderAuth takes a role prop and forwards it to UserMenu; its existing tests still pass with the new prop.
- The site header passes the session user's role to HeaderAuth (no test).
  Verify: npx vitest run --project=unit components/layout/user-menu.test.tsx => all tests pass, including the ADMIN and non-ADMIN "Panel" cases

### T5 - Prove the admin login round trip to the panel end to end

Delivers: An E2E run shows an admin opening /admin, being sent to login, logging in with the seeded admin credentials and landing back on the panel.
Covers: R1, D9
Files: +tests/e2e/admin-panel.spec.ts
Blocked-by: T1, T2
TDD: none (no-runtime)
Tests: integration
Seam: /admin in the browser | tests/e2e/admin-panel.spec.ts
Model: haiku
DoD:

- A guest opening /admin is sent to /login, logs in with ADMIN_SEED_EMAIL / ADMIN_SEED_PASSWORD (as tests/e2e/login.spec.ts does) and ends on /admin showing the heading "Panel administracyjny" (R1).
  Verify: npx playwright test tests/e2e/admin-panel.spec.ts => the test passes (prereq: npm run db:seed)
