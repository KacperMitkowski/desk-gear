# Outcome: Admin: product list (issue #52, P1)

Issue: #52

## Summary

Delivered: an administrator can open `/admin/products` (R1) and browse a server-rendered table of 20 products per page with the R2 columns and past-last-page redirect (R2, R7). They can search by name, slug or variant SKU (R3). They can sort by name, creation date or total stock (R4). They can filter by leaf category and status (R5). Search, filters, sort and page live in the URL, and invalid values are ignored (R6). The list has a loading skeleton (R8), an error page with "Spróbuj ponownie" (R9) and both empty states with "Wyczyść filtry" (R10).
Not delivered: none
Spec drift: R2 "a table ... with the columns: name, category, brand, number of variants, price range, total stock and status" - the build adds a last column "Data utworzenia" (creation date), so the creation date sort has a header to click. A product with no variants shows "—" as its price range. "Wyczyść filtry" clears search, category and status but keeps the sort.
Next: nothing

## Tasks

- T1 - Parse admin product list search, filters, sort and page from URL: done 0fd81e9
- T2 - Show admin product table at /admin/products with pagination: done 3447669
- T3 - Search admin products by name, slug or variant SKU: done d72fef6
- T4 - Filter admin products by leaf category and status: done bc7cf85
- T5 - Sort admin products by name, creation date or total stock: done 4f618a8
- T6 - Show empty states of the admin product list: done 391c671
- T7 - Add loading skeleton and error page to admin product list: done 2931a17

## Notes

### T1

- decision | URL shape of sort, status, category | `sort` is one value `name|created|stock` + `-asc|-desc` (default `created-desc`); `status` is `all|active|deactivated` (default `all`); `category` is a category uuid (non-uuid ignored, as the column is `@db.Uuid`); search param is `q`. Parsed `status`/`sort` are always set (never undefined); `buildAdminProductsQuery` omits status `all`, sort `created-desc` and page 1.

### T2

- decision | Product without variants in the admin list | shown (admin lists all products); price range is null in the DTO and the cell shows "—" (`admin.products.noPrice`).
- decision | Price range when lowest equals highest | always rendered as "from – to" (literal R2), not collapsed to one price.
- decision | Zero results on page 1 | the page renders heading only (no table, no pagination); the empty state belongs to R10 (a later task). Past-last page redirects via `page > pageCount` like the orders list, so zero results with page 3 goes to page 1.
- decision | listProductsForAdmin input | takes only `{ page }`; search, category, status and sort from T1's filters are parsed and kept in page/redirect URLs but not yet applied by the query (R3-R5 are other tasks); the default order (createdAt desc, id asc) is always used.
- malformed | Critical | tests/integration/admin-products-list.integration.test.ts:175 | Test | An integration test asserts a decision in the page logic, the past-last redirect `if (page > pageCount) redirect(pageHref(pageCount))`:
  await expect(render(String(pageCount + 5), { status: "active" })).rejects.toMatchObject({
  digest: expect.stringContaining(`/admin/products?status=active&page=${pageCount}`),
  integration-tests.md: "Never for a decision in the logic" | Prove the redirect, with search, filters and sort kept, in a composite test of the page with listProductsForAdmin mocked to return page > pageCount. Drop the assertion from the integration test
- decision | Where the zero-results test (fix T2-1 #1) lives | new composite test app/admin/products/(list)/page.test.tsx (outside Files), repository mocked, service and page real; it is run beside Verify by adding app/admin/products/ to the vitest command.

### T3

- conflict | features/products/services/product.service.ts | in Files of T4, left out of the commit of T3
- decision | Provider scope | AdminProductsFiltersProvider carries only search for now (changeSearch); it receives the full URL filters (q, category, status, sort) so the debounced write keeps category, status and sort and drops page. Category/status/sort controls, clear and empty state belong to later tasks.
- decision | listProductsForAdmin input | service signature widened to `{ q?, page }` (product.service.ts is outside Files, smallest edit needed for DoD.1); repository takes `search`, applied to both findMany and count.

### T4

- decision | Leaf categories ("those with a type") | categories whose slug is a value of CATEGORY_TYPE_TO_SLUG (keys of CATEGORY_SLUG_TO_TYPE), ordered by name, including those with no products; the schema has no type column or hierarchy flag.
- decision | Where category options come from | listProductsForAdmin returns `categories: {id, name}[]` beside items (the seam's only entry); the page passes them to `AdminProductsFilters categories={...}`; service widened to `{ q?, category?, status?, page }`, repository takes `categoryId` and `isActive`.

### T5

- decision | R2 has no creation date column, yet DoD.2 needs a creation date header | added a last column "Data utworzenia" (dd.MM.yyyy, Europe/Warsaw) and `createdAt: Date` on AdminProductListItem; the existing header/cell tests of the table were updated to include it.
- decision | Direction of the first click on an inactive column | ascending for all three columns; the active column toggles asc/desc; toggling created back to desc gives the default, so no `sort` param in the URL.
- decision | Total stock sort | Prisma cannot order by a relation sum, so for stock-asc/desc the repository fetches all matching products, sorts in memory (id asc tiebreak) and slices the page; name/created use native orderBy plus id asc.
- decision | Table props | AdminProductsTable takes `filters` (q, category, status, sort) from the URL-parsed filters on the server page; header links are plain next/link built with buildAdminProductsQuery without `page`.

### T6

- decision | Does "Wyczyść filtry" keep the sort? | It clears search, category and status (what hasAdminProductFilters counts as filters) and keeps the sort, since sort is no filter; so the URL after clearing is `/admin/products` or `/admin/products?sort=...`. It stays on the list without `page`.

## Phases

- Shared: the admin panel is guarded by `app/admin/layout.tsx`; every admin Server Action calls `requireRole(["ADMIN"])` itself inside `toActionResult`, and its integration test proves a non-admin is rejected.
- Shared: deactivation uses the existing `isActive`; the shop already hides an inactive product from the PLP, answers 404 on its PDP, shows "Niedostępny" in the cart and blocks checkout; this stays unchanged.
- Shared: `loading.tsx` only inside route groups, never above `[id]`, so an unknown id answers HTTP 404.
- Shared: unchanged: the shop PLP, PDP and cart logic.
- Shared out of scope: image upload and management (a new product shows the placeholder; editing leaves existing images untouched; UploadThing is Phase 3); deleting products (only deactivation); deleting saved variants; `isFeatured`; category management; bulk actions; an unsaved-changes warning; concurrent edit detection (last write wins).

### P1 - Lista produktów (built)

- Page `/admin/products` with a new `ROUTES.ADMIN_PRODUCTS`; the admin nav "Produkty" link uses it.
- Server-rendered semantic table like the orders list, 20 per page, columns: name, category, brand, number of variants, price range from-to, total stock, status "Aktywny"/"Wyłączony"; the name links nowhere yet.
- Search over name, slug and variant SKU, case-insensitive, `%`, `_`, `\` literal.
- Sort by name, creation date, total stock, ascending or descending; default newest first.
- Filters: category (leaf categories), status ("Wszystkie", "Aktywne", "Wyłączone"); filters, sort and page in the URL; invalid values ignored.
- States: loading skeleton in a route group, error "Nie udało się wczytać produktów." with "Spróbuj ponownie", empty "Brak produktów" and "Brak produktów pasujących do filtrów" with "Wyczyść filtry".
- Decision: no TanStack Table (rejected: TanStack client table), ARCHITECTURE.md §16 checklist corrected to match §3.4.
- Tests: integration (filters, search, sort, pagination), unit (URL filter parsing).

### P2 - Tworzenie i edycja

- On the list: a "Dodaj produkt" button; the product name links to its edit page; the edit page's "Wróć do produktów" keeps the list filters through a `back` parameter, as in the orders details (rejected: back always to the unfiltered list).
- Pages `/admin/products/new` and `/admin/products/[id]` (edit by id, since the slug can change); an unknown id answers HTTP 404.
- Product fields in order: name (3-120 chars); slug; category (choice of leaf categories grouped under their parent); brand (optional, max 60); description (20-5000); "Aktywny" (checked by default). `isFeatured` is not edited (rejected: a "Wyróżniony" field).
- Slug: on create it fills itself from the name (lowercase, Polish letters without diacritics, other characters to `-`) until the admin edits it by hand; format `^[a-z0-9]+(-[a-z0-9]+)*$`, 3-120 chars; editable on edit, the old URL then answers 404 (rejected: slug read-only on edit). No slugify helper exists today.
- Variants in a new `FormFieldArray` component in `components/form` built on `useFieldArray` (none exists today); on create one empty variant and a "Dodaj wariant" button; at least one variant required.
- Variant fields: SKU 3-40 chars of uppercase letters, digits and `-`, globally unique (rejected: free text SKU); price gross > 0 and at most 99 999,99 zł with up to 2 decimals (the DB CHECK requires > 0, the existing `moneySchema` allows 0); stock integer 0-99 999; category attributes from `variantAttributesSchema`: enum values as selects, free values (color, diagonal, cable standard) as text inputs. A repeated SKU within the form gives an error at its second occurrence.
- A not yet saved variant can be removed from the form; a saved variant has no remove button and is set to stock 0 instead (the DB blocks deleting a variant referenced by an order or cart). Rejected: deleting a saved variant when unreferenced; a new variant `isActive` column.
- Changing the category is allowed: when the new category has another type, every variant's attribute fields switch to the new type's empty fields; the same type keeps the attributes. Rejected: category locked on edit.
- Product and variants save in one transaction; a taken slug or SKU returns a field error at `slug` or `variants.{n}.sku` with new codes `PRODUCT_SLUG_TAKEN` ("Ten slug jest już zajęty") and `VARIANT_SKU_TAKEN` ("Ten SKU jest już zajęty") and nothing is saved; the form shows it under the field (pattern of checkout-form nested `setError`). Rejected: a toast without the field.
- After create: redirect to the new product's edit page with toast "Produkt utworzony"; after an edit save: toast "Zmiany zapisane", staying on the page; every save calls `revalidatePath("/", "layout")`. Rejected: back to the list after both.
- Tests: unit (product and variant schema, slug generation, `FormFieldArray` add and remove, the form switching attribute fields on category change and showing server field errors); integration (create and edit with variants, taken slug and SKU, non-admin rejected, deactivated product disappears from the shop PLP); e2e "admin tworzy produkt" (created in the panel, visible on the PLP and its PDP).
