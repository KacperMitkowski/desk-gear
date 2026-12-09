# Admin: product create and edit (issue #52, P2)

Create and edit a product with its variants in the admin panel.

## Goal

An administrator can browse products in the admin product list (built in P1) but cannot create a product or edit one; today this needs direct DB access. This phase lets the administrator create and edit a product together with its variants from the panel.

## Requirements

- R1: The admin product list shows a "Dodaj produkt" button leading to the create page `/admin/products/new`, carrying the current list URL in a `back` parameter the same way as R2 (D1). [CHANGED - was: an administrator can browse products at `/admin/products` but cannot create a product or edit one]
- R2: On the admin product list the product name links to its edit page `/admin/products/{id}`, carrying the current list URL (search, filters, sort, page) in a `back` parameter; the parameter is added only when the list URL is not the bare list (D1). [CHANGED - was: an administrator can browse products at `/admin/products` but cannot create a product or edit one]
- R3: A `back` value is accepted only when it is the list path, or the list path with a query that passes the existing safe-redirect-path check; any other value falls back to the bare list.
- R4: The edit page is addressed by product id, not slug (D2); an unknown or malformed id answers HTTP 404.
- R5: The create and edit pages render after their data loads, with no loading skeleton and no own error page; an unexpected load error is handled by the existing admin panel error handling (D3).
- R6: A failed save shows an error toast with the traceId as its description, like the admin order status change.
- R7: The edit page header shows a "Wróć do produktów" link to the target from R3, the product name as the page title, and, only when the product is active and has at least one variant, a "Zobacz w sklepie" link to its shop product page opening in a new tab (D4).
- R8: The create page header shows a "Wróć do produktów" link to the target from R3, returning to the list with its search, filters, sort and page (D1).
- R9: The product form shows, in this order: name (required, 3-120 characters); slug (R11-R13); category (required, a choice of the leaf categories grouped under their parent category); brand (optional, at most 60 characters); description (required, 20-5000 characters); an "Aktywny" checkbox, checked by default on create.
- R10: The form does not edit `isFeatured`; a save keeps its current value (D5).
- R11: On create the slug fills itself from the name (lowercase, Polish letters without diacritics, every run of other characters turned into a single `-`, no leading or trailing `-`) until the admin edits the slug field by hand; after that it no longer follows the name.
- R12: A slug matches `^[a-z0-9]+(-[a-z0-9]+)*$` and has 3-120 characters.
- R13: On edit the slug is editable and does not follow the name; after a slug change the old shop URL answers 404 (D6).
- R14: On create the form starts with one empty variant; a "Dodaj wariant" button adds an empty variant; a product with no variant cannot be saved.
- R15: Variant SKU is required, 3-40 characters of uppercase letters, digits and `-`, and globally unique (D7).
- R16: A SKU repeated within the form gives an error at its second and every later occurrence, not at the first.
- R17: Variant gross price is a text field with a "zł" suffix accepting both "99,99" and "99.99", at most 2 decimal places, value > 0 and at most 99 999,99 zł (D8).
- R18: The price is saved as the canonical dot string ("99.99"); on edit a saved price shows with a comma ("99,99").
- R19: Variant stock is a required integer 0-99 999.
- R20: Each variant shows the attributes of the selected category's type, every attribute required: enum attributes as selects with the enum values; free attributes (`color`, monitor `diagonal` matching `^\d+(\.\d+)?$`, cable `standard`) as text inputs.
- R21: A variant not yet saved has a remove button that removes it from the form; a saved variant has no remove button and is retired by setting its stock to 0 (D9).
- R22: The category can be changed on create and on edit: when the new category has another type, every variant's attribute fields switch to the new type's empty fields; when it has the same type, the attributes are kept (D10).
- R23: A save stores the product and all its variants in one DB transaction: create inserts the product and its variants; edit updates the product, updates existing variants and inserts new ones.
- R24: A slug or SKU already taken in the DB gives a field error at `slug` or `variants.{n}.sku` (codes in Contracts) shown under that field, and nothing is saved (D11).
- R25: Server field errors, including nested paths, are shown under their form field; a server error with no field falls back to a business error.
- R26: Only an administrator can save: a request with no session is rejected with `errors.UNAUTHORIZED`, a customer with `errors.FORBIDDEN`, and nothing changes.
- R27: After a create the save returns the new product's id; the form shows the toast "Produkt utworzony" and navigates to that product's edit page (D12).
- R28: After an edit save the form shows the toast "Zmiany zapisane" and stays on the edit page with the saved values (D13).
- R29: After every successful save the shop PLP, the PDP and the admin product list show the change.
- R30: The description is plain text, not markdown; the shop PDP keeps rendering it as plain text (D15).
- R31: An empty or whitespace-only brand saves as `null`.

## Out of scope

- Image upload and management: a new product shows the existing `ProductImagePlaceholder`; editing leaves existing images untouched.
- Deleting products (only deactivation through "Aktywny").
- Deleting saved variants.
- Editing `isFeatured`.
- Category management.
- Bulk actions.
- An unsaved-changes warning.
- Concurrent edit detection: the last write wins, also over stock changed meanwhile by checkout.

## Must not change

- The shop PLP hides inactive products and products with zero variants.
- The PDP answers 404 for an inactive product or one without variants.
- The cart shows "Niedostępny" and checkout is blocked for an inactive product.
- The shop PLP, PDP and cart logic are not changed.
- A product without images shows the existing `ProductImagePlaceholder`.

## Decisions

- D1: "Wróć do produktów" on the edit and the create page returns to the filtered list through `back`, as the admin order details do. Rejected (user): always back to the unfiltered list; the create page always returning to the unfiltered list.
- D2: Edit by id. Rejected: by slug, because the slug can change (R13).
- D3: No loading skeleton and no own error page for the create and edit pages. Rejected: a skeleton in a route group under `[id]` plus an error page "Nie udało się wczytać produktu." with "Spróbuj ponownie". Decided by the user.
- D4: The edit header shows the product name and a conditional shop link. Rejected: only "Wróć do produktów" and a fixed title "Edytuj produkt". Decided by the user.
- D5: No `isFeatured` field. Rejected: a "Wyróżniony" field.
- D6: Slug editable on edit. Rejected: slug read-only on edit.
- D7: SKU restricted to the R15 format. Rejected (user): free text SKU.
- D8: Price as a text field accepting a comma or a dot. Rejected: a dot-only field like the existing money schema, which accepts only a dot and allows 0; the existing number input converts to a number and does not fit money. Decided by the user.
- D9: Saved variants are never deleted, only retired by stock 0, because the DB blocks deleting a variant referenced by an order item or cart item. Rejected (user): deleting a saved variant when it is unreferenced; a new variant `isActive` column.
- D10: Category changeable on edit. Rejected (user): category locked on edit.
- D11: A taken slug or SKU is reported at its field. Rejected (user): a toast without the field.
- D12: After create the client shows the toast and then navigates, as the register form does. Rejected: a server redirect with `?created=1` turned into a toast by the edit page. Decided by the user.
- D13: After an edit save the admin stays on the edit page. Rejected (user): back to the list after both create and edit.
- D14: The e2e test deletes the product it created. Rejected: leaving the product in the DB. Decided by the user.
- D15: Plain text description. Rejected: markdown description. Decided by the user.

## Contracts

New error codes, with messages as i18n keys in the common errors file:

```
PRODUCT_SLUG_TAKEN  -> field: slug              -> "Ten slug jest już zajęty"
VARIANT_SKU_TAKEN   -> field: variants.{n}.sku  -> "Ten SKU jest już zajęty"
```

## Constraints

- A leaf category is one whose slug has a category type mapping in the product schemas; every leaf has a parent through the Category `parent`/`children` self-relation (seed roots: Peryferia, Wyświetlacze, Pamięci i łączność, Stanowisko pracy, Odzież). Today the leaf category lookup returns only id and name sorted by name, so the grouping in R9 needs the parent.
- Variant attributes and their validation come from the existing variant attributes schema (a discriminated union on `categoryType`).
- DB: SKU is `@unique`; price is `Decimal(10,2)` with CHECK `price_gross > 0`; stock has CHECK `stock_quantity >= 0`; deleting a referenced variant is blocked by `ON DELETE RESTRICT`.
- No slugify helper, diacritics map, comma-parsing form or field array exists today.
- Variants are edited through a new reusable field-array component among the shared form components, built on react-hook-form `useFieldArray`, following the existing form components (`useFormContext`/`useController`, shared error message resolution).
- Server field errors reach the form the way the checkout form handles them (`setError` with the joined path); `ActionResult` and `toActionResult` already carry `fieldErrors` with a `path`, and an `AppError` with a `field` gives one field error.
- The save Server Actions follow the admin order status change action: `"use server"`, everything inside `toActionResult`, `requireRole(["ADMIN"])` called by the action itself, then schema parse, service call and `revalidatePath("/", "layout")`.
- No `loading.tsx` above `[id]`: it would make an unknown id answer 200 instead of 404.
- Toasts use sonner, with the Toaster in the root layout.

## Tests

- Unit: product and variant schema (limits, SKU format, price with comma and dot, duplicate SKU in the form), slug generation (Polish letters, separators, trimming), the field-array component add and remove, the product form switching attribute fields on a category change of another type and keeping them on the same type, the form showing server field errors under `slug` and `variants.{n}.sku`.
- Integration against a real DB, with auth and `next/cache` mocked as in the admin order status change integration test: create with variants, edit with a new variant and changed fields, taken slug and taken SKU give field errors and save nothing, non-admin rejected, a product deactivated through edit disappears from the shop PLP.
- E2E "admin tworzy produkt": logs in inline as the seed admin (`ADMIN_SEED_EMAIL`/`ADMIN_SEED_PASSWORD` with defaults, like the admin orders e2e), creates a product in the panel with a name, slug and SKU unique per run (time suffix), checks it on the shop PLP and its PDP, and deletes it through Prisma in `afterAll`.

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
