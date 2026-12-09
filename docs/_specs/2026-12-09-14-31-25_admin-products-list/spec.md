# Admin: product list (issue #52, P1)

Phase P1 of issue #52: a product list in the admin panel; P2 (create and edit) follows in its own run.

## Goal

Products can only be added by the seed today. The administrator needs to browse, add, edit and deactivate products and their variants in the admin panel without a developer (issue #52, ARCHITECTURE.md §16 Phase 2). This phase gives the administrator a view of all products, active and deactivated, as the base for creating and editing them in P2.

## Requirements

- R1: An administrator opening `/admin/products` sees the product list; the route has its own `ROUTES.ADMIN_PRODUCTS` entry and the admin nav "Produkty" link uses it. [CHANGED - was: the "Produkty" link pointed to a hard-coded `/admin/products` path that did not exist (404), and the routes had no products entry]
- R2: The list is a table of 20 products per page with the columns: name, category, brand (free text, may be empty), number of variants, price range from-to (lowest and highest variant gross price), total stock (sum of the variants' stock) and status "Aktywny" or "Wyłączony". The name links nowhere.
- R3: A search matches product name, slug or any variant SKU, case-insensitive, with `%`, `_` and `\` matched literally, as in the admin orders list.
- R4: The list can be sorted by name, creation date or total stock, ascending or descending; with no sort chosen it shows the newest products first (creation date descending).
- R5: The list can be filtered by category, offering the leaf categories (those with a type), and by status "Wszystkie", "Aktywne" or "Wyłączone".
- R6: Search, filters, sort and page live in the URL; an invalid URL value is ignored and its default applies, as in the admin orders list.
- R7: A page number past the last page redirects to the last page, keeping the search, filters and sort, as the admin orders list does; with zero results the list stays on page 1 and shows the empty state (R10).
- R8: While the list loads, a loading skeleton is shown.
- R9: When the list fails to load, an error page shows "Nie udało się wczytać produktów." with a "Spróbuj ponownie" button that retries.
- R10: With no products at all, the list shows "Brak produktów"; with no products matching the search or filters, it shows "Brak produktów pasujących do filtrów" with a "Wyczyść filtry" button.

## Out of scope

- Everything of P2: creating and editing products, the "Dodaj produkt" button, name links to the edit page with the `back` parameter.
- Everything out of scope of the whole issue, listed under ## Phases.

## Must not change

- The admin panel guard: no session leads to login, a non-ADMIN user gets not found.
- The shop's handling of inactive products: the PLP lists only active products with variants, the PDP answers not found for an inactive product, the cart marks its items "Niedostępny" and blocks checkout, and order placement rejects them.
- The shop PLP, PDP and cart logic, the admin orders list and the other admin pages.

## Decisions

- D1: The list is a server-rendered semantic table like the admin orders list, with search, filters, sort and page in the URL and the query in a service; the ARCHITECTURE.md §16 Phase 2 checklist item "lista produktów (TanStack Table)" is corrected to match §3.4. Rejected: TanStack Table as a client table, because ARCHITECTURE.md §3.4 and §10.4 state admin lists are server tables without TanStack (the package is not installed).
- D2: The search covers variant SKU as well (R3). Rejected: search without SKU.
- D3: Sorting covers total stock as well (R4). Rejected: sort by name and date only.
- D4: The issue is split into two phases: P1 list, P2 create and edit. Rejected: three parts (list, create, edit) and no split.
- D5: The P2 product field limits (name 3-120, description 20-5000, brand max 60) come from the sample `createProductSchema` in ARCHITECTURE.md §6.1; category ids are uuid, not cuid as in that sample. [agent]
- D6: A page past the last one redirects (R7). Rejected: showing the empty state without a redirect.

## Constraints

- The loading skeleton and error page sit inside a route group, never above a future `[id]` page, so P2's unknown product id answers HTTP 404.

## Tests

Integration tests of the list service and page against the shared seeded database, covering filters, search including literal wildcards, sort and pagination, asserting on own test data rather than absolute counts; unit tests of parsing the search, filters, sort and page from the URL.

## Phases

- Shared: the admin panel is guarded by `app/admin/layout.tsx`; every admin Server Action calls `requireRole(["ADMIN"])` itself inside `toActionResult`, and its integration test proves a non-admin is rejected.
- Shared: deactivation uses the existing `isActive`; the shop already hides an inactive product from the PLP, answers 404 on its PDP, shows "Niedostępny" in the cart and blocks checkout; this stays unchanged.
- Shared: `loading.tsx` only inside route groups, never above `[id]`, so an unknown id answers HTTP 404.
- Shared: unchanged: the shop PLP, PDP and cart logic.
- Shared out of scope: image upload and management (a new product shows the placeholder; editing leaves existing images untouched; UploadThing is Phase 3); deleting products (only deactivation); deleting saved variants; `isFeatured`; category management; bulk actions; an unsaved-changes warning; concurrent edit detection (last write wins).

### P1 - Lista produktów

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
