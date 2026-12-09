Invoke the viber:spec-implementor skill to implement this plan.

# Admin: product list (issue #52, P1)

Spec: docs/\_specs/2026-12-09-14-31-25_admin-products-list/spec.md
Plan: C:/Users/Dell/.claude/plans/tidy-beaming-meadow-of-5a508089-fa1e-415d-86fd-5fb5f132f8c2.md
Issue: #52

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5
- Wave 6: T6
- Wave 7: T7

## Tasks

### T1 - Parse admin product list search, filters, sort and page from URL

Delivers: The admin product list reads its search, category, status, sort and page from the URL, ignoring invalid values in favour of their defaults, and builds list URLs from them.
Covers: R6
Files: lib/routes.ts, +features/products/admin-product-filters.ts, +features/products/admin-product-filters.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: parseAdminProductFilters, hasAdminProductFilters, buildAdminProductsQuery | features/products/admin-product-filters.test.ts
Model: sonnet
DoD:

- `ROUTES.ADMIN_PRODUCTS` is `/admin/products` beside `ROUTES.ADMIN_ORDERS` (no test).
- `parseAdminProductFilters` returns the trimmed search (empty means none), the category, the status (all, active, deactivated), the sort (name, creation date or total stock, ascending or descending) and the page from the URL, as R6 states.
- An invalid page, status, category or sort value is ignored and its default applies: page 1, all statuses, no category, creation date descending (R4, R6).
- `hasAdminProductFilters` is true only when a search, category or status is set; page and sort are no filters.
- `buildAdminProductsQuery` returns `ROUTES.ADMIN_PRODUCTS` with only the set search, category, status, non-default sort and page above 1 as parameters.
  Verify: npx vitest run features/products/admin-product-filters.test.ts => all tests pass

### T2 - Show admin product table at /admin/products with pagination

Delivers: An administrator opening `/admin/products` from the "Produkty" nav link sees all products, active and deactivated, newest first, 20 per page, with the R2 columns; a page past the last redirects to the last one.
Covers: R1, R2, R4, R7, D1, D6
Files: features/admin/components/admin-nav.tsx, features/products/constants.ts, features/products/repositories/product.repository.ts, features/products/services/product.service.ts, +app/admin/products/(list)/page.tsx, +features/admin/components/admin-products-table.tsx, +features/admin/components/admin-products-table.test.tsx, i18n/pl/admin/admin.json, +tests/integration/admin-products-list.integration.test.ts, ARCHITECTURE.md
Blocked-by: T1
TDD: required
Tests: integration
Seam: listProductsForAdmin, AdminProductsTable | tests/integration/admin-products-list.integration.test.ts, features/admin/components/admin-products-table.test.tsx
UI: accessibility, data-display, typography
Model: sonnet
DoD:

- The admin nav "Produkty" link uses `ROUTES.ADMIN_PRODUCTS` (R1) (no test).
- `listProductsForAdmin` returns active and deactivated products, `ADMIN_PRODUCTS_PAGE_SIZE` (20) per page, creation date descending with an id tiebreak when no sort is set (R4), each with category, brand, variant count, lowest and highest variant gross price as Money and stock sum (R2), plus total, page and pageCount = max(1, ceil(total/20)).
- `/admin/products` renders the products of the requested page in a server-rendered semantic table with the R2 columns, the name as plain text, an empty brand allowed and status "Aktywny" or "Wyłączony" (R2, D1).
- A page number past the last page redirects to the last page keeping search, filters and sort; with zero results the list stays on page 1 without a redirect (R7).
- The ARCHITECTURE.md §16 Phase 2 checklist item "lista produktów (TanStack Table)" names a server table without TanStack, matching §3.4 (D1) (no test).
  Verify: npx vitest run tests/integration/admin-products-list.integration.test.ts features/admin/components/admin-products-table.test.tsx => all tests pass

### T3 - Search admin products by name, slug or variant SKU

Delivers: The administrator types in the search box of the product list and sees only products whose name, slug or any variant SKU matches, with `%`, `_` and `\` matched literally.
Covers: R3, R6, D2
Files: features/products/repositories/product.repository.ts, +features/admin/components/admin-products-filters-state.tsx, +features/admin/components/admin-products-filters.tsx, +features/admin/components/admin-products-filters.test.tsx, app/admin/products/(list)/page.tsx, i18n/pl/admin/admin.json, tests/integration/admin-products-list.integration.test.ts
Blocked-by: T2
TDD: required
Tests: integration
Seam: listProductsForAdmin, AdminProductsFilters | tests/integration/admin-products-list.integration.test.ts, features/admin/components/admin-products-filters.test.tsx
UI: accessibility, forms
Model: sonnet
DoD:

- `listProductsForAdmin` with a search returns only products whose name, slug or a variant SKU contains it case-insensitively, `%`, `_` and `\` matched literally (R3, D2).
- Typing in the search box writes the trimmed search to the URL after a debounce via `router.replace`, dropping the page and keeping category, status and sort (R6).
- Navigating to a list URL from outside (e.g. back) resets the search box to the URL's search.
  Verify: npx vitest run tests/integration/admin-products-list.integration.test.ts features/admin/components/admin-products-filters.test.tsx => all tests pass

### T4 - Filter admin products by leaf category and status

Delivers: The administrator picks a leaf category and a status "Wszystkie", "Aktywne" or "Wyłączone" and sees only the matching products.
Covers: R5, R6
Files: features/products/repositories/product.repository.ts, features/products/services/product.service.ts, features/admin/components/admin-products-filters.tsx, features/admin/components/admin-products-filters.test.tsx, features/admin/components/admin-products-filters-state.tsx, app/admin/products/(list)/page.tsx, i18n/pl/admin/admin.json, tests/integration/admin-products-list.integration.test.ts
Blocked-by: T3
TDD: required
Tests: integration
Seam: listProductsForAdmin, AdminProductsFilters | tests/integration/admin-products-list.integration.test.ts, features/admin/components/admin-products-filters.test.tsx
UI: accessibility, forms
Model: sonnet
DoD:

- `listProductsForAdmin` with a category returns only that category's products and with a status only active or only deactivated ones (R5).
- The category options are the leaf categories (those with a type) only (R5).
- The category select and the status select "Wszystkie", "Aktywne", "Wyłączone" write their value to the URL, dropping the page and keeping search and sort (R6).
  Verify: npx vitest run tests/integration/admin-products-list.integration.test.ts features/admin/components/admin-products-filters.test.tsx => all tests pass

### T5 - Sort admin products by name, creation date or total stock

Delivers: The administrator clicks a sortable column header and the product list is ordered by name, creation date or total stock, ascending or descending.
Covers: R4, R6, D3
Files: features/products/repositories/product.repository.ts, features/admin/components/admin-products-table.tsx, features/admin/components/admin-products-table.test.tsx, app/admin/products/(list)/page.tsx, i18n/pl/admin/admin.json, tests/integration/admin-products-list.integration.test.ts
Blocked-by: T2
TDD: required
Tests: integration
Seam: listProductsForAdmin, AdminProductsTable | tests/integration/admin-products-list.integration.test.ts, features/admin/components/admin-products-table.test.tsx
UI: accessibility, data-display
Model: sonnet
DoD:

- `listProductsForAdmin` orders by name, creation date or total stock (sum of variant stock), ascending or descending, with an id tiebreak, across pages (R4, D3).
- The name, creation date and total stock headers link to the list sorted by that column, toggling the direction of the active sort, keeping search and filters and dropping the page (R6).
  Verify: npx vitest run tests/integration/admin-products-list.integration.test.ts features/admin/components/admin-products-table.test.tsx => all tests pass

### T6 - Show empty states of the admin product list

Delivers: With no products the list shows "Brak produktów"; with no products matching the search or filters it shows "Brak produktów pasujących do filtrów" and a "Wyczyść filtry" button that clears them.
Covers: R10, R7
Files: +features/admin/components/admin-products-empty-state.tsx, +features/admin/components/admin-products-empty-state.test.tsx, features/admin/components/admin-products-filters-state.tsx, app/admin/products/(list)/page.tsx, i18n/pl/admin/admin.json
Blocked-by: T3
TDD: required
Tests: unit
Seam: AdminProductsEmptyState | features/admin/components/admin-products-empty-state.test.tsx
UI: states, accessibility
Model: sonnet
DoD:

- With zero results and no filter set (`hasAdminProductFilters` false) the list shows "Brak produktów" instead of the table (R10).
- With zero results and a search or filter set it shows "Brak produktów pasujących do filtrów" and a "Wyczyść filtry" button (R10).
- "Wyczyść filtry" cancels a pending search and navigates to the list without search and filters.
  Verify: npx vitest run features/admin/components/admin-products-empty-state.test.tsx => all tests pass

### T7 - Add loading skeleton and error page to admin product list

Delivers: While the product list loads a skeleton shows, and when it fails "Nie udało się wczytać produktów." shows with a "Spróbuj ponownie" button that retries.
Covers: R8, R9
Files: +app/admin/products/(list)/loading.tsx, +app/admin/products/(list)/error.tsx, +app/admin/products/(list)/error.test.tsx, app/admin/CLAUDE.md, i18n/pl/admin/admin.json
Blocked-by: T2
TDD: required
Tests: unit
Seam: error page default export | app/admin/products/(list)/error.test.tsx
UI: states, accessibility
Model: sonnet
DoD:

- The error page in `app/admin/products/(list)/` shows "Nie udało się wczytać produktów." and a "Spróbuj ponownie" button whose click calls the retry (R9).
- `app/admin/products/(list)/loading.tsx` renders a skeleton of the filters and table, inside the `(list)` route group only (R8) (no test).
- `app/admin/CLAUDE.md` lists `products/(list)/` among the route groups holding `loading.tsx` and keeps loading and error files never above a future `[id]` page (no test).
  Verify: npx vitest run "app/admin/products/(list)/error.test.tsx" => all tests pass
