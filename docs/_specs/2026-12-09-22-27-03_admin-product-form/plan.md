Invoke the viber:spec-implementor skill to implement this plan.

# Admin: product create and edit (issue #52, P2)

Spec: docs/\_specs/2026-12-09-22-27-03_admin-product-form/spec.md
Plan: C:/Users/Dell/.claude/plans/tidy-beaming-meadow-of-5a508089-fa1e-415d-86fd-5fb5f132f8c2.md
Issue: #52

## Order

- Wave 1: T1, T2, T5
- Wave 2: T3
- Wave 3: T4
- Wave 4: T6
- Wave 5: T7
- Wave 6: T8
- Wave 7: T9
- Wave 8: T10

## Tasks

### T1 - Add the product and variant form schema

Delivers: A product with its variants submitted by the admin is accepted or rejected with field errors by the limits of R9, R12, R14-R20 and R31, and a valid price comes out as a canonical dot string.
Covers: R9, R12, R14, R15, R16, R17, R18, R19, R20, R31, D7, D8
Files: features/products/schemas.ts, features/products/schemas.test.ts
Blocked-by: none
TDD: required
Tests: unit
Seam: product form schema in features/products/schemas.ts | features/products/schemas.test.ts
Model: sonnet
DoD:

- The schema enforces the name, category, brand and description rules of R9: a name of 2 or 121 characters, a missing category, a brand of 61 characters and a description of 19 or 5001 characters each give an error at their field.
- A slug outside R12 (uppercase, leading or trailing `-`, `--`, 2 or 121 characters) gives an error at `slug`; a valid slug passes.
- A product with no variant gives an error and is rejected (R14).
- A SKU outside R15 (lowercase, space, 2 or 41 characters) gives an error at `variants.{n}.sku`.
- A SKU repeated in the form gives an error at its second and every later occurrence and none at the first (R16).
- A price of "99,99" and "99.99" both parse to "99.99"; "0", "0,00", "1,999", "100000" and "abc" give an error at `variants.{n}.price`; "99999,99" passes (R17, R18).
- A stock that is negative, not an integer or above 99 999 gives an error at `variants.{n}.stock`; 0 and 99 999 pass (R19).
- Variant attributes are validated by `variantAttributesSchema` for the category type: a missing attribute or a monitor `diagonal` of "27a" gives an error under `variants.{n}.attributes` (R20).
- An empty or whitespace-only brand parses to `null` (R31).
- A variant may carry the id of a saved variant, and the schema has no `isFeatured` field (no test).
  Verify: npx vitest run features/products/schemas.test.ts => all tests pass

### T2 - Add the reusable FormFieldArray form component

Delivers: A form built on react-hook-form can show a list of rows with an add button and a remove button only on the rows allowed to be removed.
Covers: R14, R21
Files: +components/form/form-field-array.tsx, +components/form/form-field-array.test.tsx
Blocked-by: none
TDD: required
Tests: unit
Seam: FormFieldArray | components/form/form-field-array.test.tsx
UI: accessibility, forms
Model: sonnet
DoD:

- Clicking the add button appends a row built from the given empty value.
- Clicking a row's remove button removes that row from the form values.
- A row the caller marks as not removable shows no remove button.
- The component follows the other components in components/form (`useFormContext`, shared error message resolution) and shows the array-level error under the list.
  Verify: npx vitest run components/form/form-field-array.test.tsx => all tests pass

### T3 - Save a new product with its variants from an admin action

Delivers: An administrator's create request stores the product and its variants in one transaction and returns the new id; a taken slug or SKU gives a field error and stores nothing; a non-admin is rejected.
Covers: R15, R23, R24, R26, R27, R29, R31, D11
Files: lib/errors/app-error.ts, i18n/pl/common/errors.json, features/products/repositories/product.repository.ts, features/products/services/product.service.ts, +features/admin/actions/create-product.action.ts, +tests/integration/admin-save-product.integration.test.ts, features/admin/CLAUDE.md
Blocked-by: T1
TDD: required
Tests: integration
Seam: create product action | tests/integration/admin-save-product.integration.test.ts
Model: sonnet
DoD:

- The create action, built as the Constraints state for save actions, inserts the product and all its variants in one transaction and returns the new product's id (R23, R27).
- A slug already in the DB returns a field error `PRODUCT_SLUG_TAKEN` at `slug`, and a SKU already in the DB returns `VARIANT_SKU_TAKEN` at `variants.{n}.sku` of the variant carrying it; in both cases no product and no variant is stored (R15, R24).
- The two error codes and their messages exist as in Contracts (no test).
- A request with no session returns `errors.UNAUTHORIZED` and one from a customer `errors.FORBIDDEN`, and nothing is stored (R26).
- A successful create calls `revalidatePath("/", "layout")` (R29).
- A product saved with a whitespace-only brand is stored with brand `null` (R31).
- features/admin/CLAUDE.md lists the create product action beside the order status change (no test).
  Verify: npx vitest run tests/integration/admin-save-product.integration.test.ts => all tests pass

### T4 - Save an edited product with its variants from an admin action

Delivers: An administrator's edit request updates the product, updates its existing variants and inserts new ones in one transaction, keeps `isFeatured`, and a deactivated product leaves the shop PLP.
Covers: R10, R13, R23, R24, R26, R29, R31, D5, D6, D9
Files: features/products/repositories/product.repository.ts, features/products/services/product.service.ts, +features/admin/actions/update-product.action.ts, tests/integration/admin-save-product.integration.test.ts, features/admin/CLAUDE.md
Blocked-by: T3
TDD: required
Tests: integration
Seam: update product action | tests/integration/admin-save-product.integration.test.ts
Model: sonnet
DoD:

- The edit action, built as the Constraints state for save actions, updates the product's fields, updates each variant sent with its id and inserts each variant sent without one, in one transaction; no saved variant is deleted (R23).
- An edit keeps the product's `isFeatured` value (R10).
- After an edit changing the slug, the PDP lookup by the old slug answers not found and by the new slug finds the product (R13).
- A slug or SKU taken by another product returns the field error of R24 and nothing of the edit is stored.
- A request with no session returns `errors.UNAUTHORIZED` and one from a customer `errors.FORBIDDEN`, and the product is unchanged (R26).
- A product deactivated through an edit no longer appears in the shop PLP query, and the edit calls `revalidatePath("/", "layout")` (R29).
- An edit with a whitespace-only brand stores brand `null` (R31).
- features/admin/CLAUDE.md lists the update product action (no test).
  Verify: npx vitest run tests/integration/admin-save-product.integration.test.ts => all tests pass

### T5 - Link the admin product list to create and edit pages

Delivers: On the admin product list the admin sees a "Dodaj produkt" button and each product name as a link, both carrying the current list URL in `back`.
Covers: R1, R2, R3, D1
Files: lib/routes.ts, +features/products/admin-product-back.ts, +features/products/admin-product-back.test.ts, app/admin/products/(list)/page.tsx, app/admin/products/(list)/page.test.tsx, features/admin/components/admin-products-table.tsx, features/admin/components/admin-products-table.test.tsx, i18n/pl/admin/admin.json
Blocked-by: none
TDD: required
Tests: composite
Seam: admin product back builder and parser with AdminProductsTable and the admin product list page | features/products/admin-product-back.test.ts, features/admin/components/admin-products-table.test.tsx, app/admin/products/(list)/page.test.tsx
UI: accessibility, data-display
Model: sonnet
DoD:

- The back builder gives `/admin/products/new` and `/admin/products/{id}` without `back` for the bare list and with `back` holding the list URL otherwise (R1, R2).
- The back parser returns the list URL only for the list path or the list path with a query passing `isSafeRedirectPath`, and the bare list for any other value (R3).
- Each product name in the table links to its edit page carrying the current list URL in `back` (R2).
- The list page shows a "Dodaj produkt" button linking to the create page with the current list URL in `back` (R1).
- `ROUTES` has the create page path and the edit page path by id (no test).
  Verify: npx vitest run features/products/admin-product-back.test.ts features/admin/components/admin-products-table.test.tsx "app/admin/products/(list)/page.test.tsx" => all tests pass

### T6 - Create a product from the admin create page

Delivers: At `/admin/products/new` the admin fills the product form with variants, saves it, sees "Produkt utworzony" and lands on the new product's edit page; a failed save shows an error toast with the traceId.
Covers: R5, R6, R8, R9, R11, R14, R17, R19, R20, R21, R27, D1, D3, D8, D9, D12
Files: +features/products/slugify.ts, +features/products/slugify.test.ts, features/products/repositories/product.repository.ts, features/products/services/product.service.ts, +features/admin/components/admin-product-form.tsx, +features/admin/components/admin-product-form.test.tsx, +app/admin/products/new/page.tsx, i18n/pl/admin/admin.json, tests/integration/admin-save-product.integration.test.ts
Blocked-by: T1, T2, T3, T5
TDD: required
Tests: integration
Seam: slugify with AdminProductForm in create mode and the leaf category lookup | features/products/slugify.test.ts, features/admin/components/admin-product-form.test.tsx, tests/integration/admin-save-product.integration.test.ts
UI: accessibility, forms, layout-spacing, states
Model: sonnet
DoD:

- The slug helper turns a name into a slug as R11 states: "Klawiatura Żółta Ąę-ŚĆ!" gives "klawiatura-zolta-ae-sc", with no leading or trailing `-`.
- On create the slug field follows the name until the admin types in the slug field, then no longer follows it (R11).
- The form shows its fields in the order of R9, with "Aktywny" checked, and starts with one empty variant; "Dodaj wariant" adds another (R9, R14).
- The leaf category lookup returns each leaf with its parent, and the category field groups the leaves under their parent (R9).
- Each variant shows SKU, a price text field with a "zł" suffix, stock and the attributes of the selected category's type: enum attributes as selects of the enum values, free attributes as text inputs (R17, R19, R20).
- A variant not yet saved has a remove button that removes it from the form (R21).
- A successful save calls the create action, shows the toast "Produkt utworzony" and navigates to the edit page of the returned id (R27).
- A failed save shows an error toast with the traceId as its description (R6).
- The create page shows a "Wróć do produktów" link to the target the back parser gives for its `back` parameter (R8).
- The create page has no `loading.tsx` and no `error.tsx` of its own (R5) (no test).
  Verify: npx vitest run features/products/slugify.test.ts features/admin/components/admin-product-form.test.tsx tests/integration/admin-save-product.integration.test.ts => all tests pass

### T7 - Switch variant attribute fields on a category change

Delivers: When the admin picks a category of another type every variant shows that type's empty attribute fields; a category of the same type keeps the entered attributes.
Covers: R22, D10
Files: features/admin/components/admin-product-form.tsx, features/admin/components/admin-product-form.test.tsx
Blocked-by: T6
TDD: required
Tests: unit
Seam: AdminProductForm | features/admin/components/admin-product-form.test.tsx
UI: forms
Model: sonnet
DoD:

- Changing the category to one of another type replaces every variant's attribute fields with the new type's empty fields.
- Changing the category to another leaf of the same type keeps every variant's entered attributes.
  Verify: npx vitest run features/admin/components/admin-product-form.test.tsx => all tests pass

### T8 - Show server field errors under their form fields

Delivers: A save answered with field errors shows each message under its field, including a taken slug and a taken variant SKU; an error with no matching field shows as a business error.
Covers: R24, R25, D11
Files: features/admin/components/admin-product-form.tsx, features/admin/components/admin-product-form.test.tsx
Blocked-by: T6
TDD: required
Tests: unit
Seam: AdminProductForm | features/admin/components/admin-product-form.test.tsx
UI: forms, states
Model: sonnet
DoD:

- A `PRODUCT_SLUG_TAKEN` field error at `slug` shows "Ten slug jest już zajęty" under the slug field.
- A `VARIANT_SKU_TAKEN` field error at `variants.1.sku` shows "Ten SKU jest już zajęty" under the second variant's SKU field, set with the joined path as the checkout form does.
- A server error with no field shows as a business error, not under a field.
  Verify: npx vitest run features/admin/components/admin-product-form.test.tsx => all tests pass

### T9 - Edit a product from the admin edit page

Delivers: At `/admin/products/{id}` the admin sees the product's header and its form filled with the saved values, saves changes, sees "Zmiany zapisane" and stays on the page; an unknown or malformed id answers 404.
Covers: R4, R5, R6, R7, R10, R13, R18, R21, R28, D1, D2, D3, D4, D5, D6, D9, D13
Files: features/products/repositories/product.repository.ts, features/products/services/product.service.ts, +app/admin/products/[id]/page.tsx, +app/admin/products/[id]/page.test.tsx, app/admin/CLAUDE.md, features/admin/components/admin-product-form.tsx, features/admin/components/admin-product-form.test.tsx, i18n/pl/admin/admin.json, tests/integration/admin-save-product.integration.test.ts
Blocked-by: T4, T5, T6
TDD: required
Tests: integration
Seam: admin product get-by-id service with AdminProductForm in edit mode and the admin product edit page | tests/integration/admin-save-product.integration.test.ts, features/admin/components/admin-product-form.test.tsx, app/admin/products/[id]/page.test.tsx
UI: accessibility, forms, layout-spacing, states
Model: sonnet
DoD:

- The admin get-by-id service returns the product with its category and variants (id, SKU, price, stock, attributes), and calls `notFound()` for an unknown id and for a malformed id (R4).
- In edit mode the form shows the saved values, a saved price with a comma ("99,99"), and the slug does not follow the name (R13, R18).
- A saved variant has no remove button; a variant added on the page has one (R21).
- A successful save calls the update action with each saved variant's id, shows the toast "Zmiany zapisane" and stays on the edit page showing the saved values (R28).
- A failed edit save shows an error toast with the traceId as its description (R6).
- The form sends no `isFeatured` (R10).
- The edit page header shows "Wróć do produktów" to the target the back parser gives for `back`, the product name as title, and a "Zobacz w sklepie" link to the shop product page in a new tab shown for an active product with a variant and hidden for an inactive product and for one with no variant (R7).
- The edit page has no `loading.tsx` and no `error.tsx` of its own and none above `[id]`, and app/admin/CLAUDE.md states the products `[id]` rule as built (R5) (no test).
  Verify: npx vitest run tests/integration/admin-save-product.integration.test.ts features/admin/components/admin-product-form.test.tsx "app/admin/products/[id]/page.test.tsx" => all tests pass

### T10 - Prove an admin-created product reaches the shop end to end

Delivers: The e2e test "admin tworzy produkt" creates a product in the panel and finds it on the shop PLP and its PDP.
Covers: R1, R27, R29, R30, D14, D15
Files: +tests/e2e/admin-products.spec.ts
Blocked-by: T5, T6, T9
TDD: none (shape)
Tests: integration
Seam: e2e "admin tworzy produkt" | tests/e2e/admin-products.spec.ts
Model: haiku
DoD:

- The test logs in inline as the seed admin as the admin orders e2e does, opens the create page through "Dodaj produkt", and creates a product with a name, slug and SKU unique per run (R1, R27).
- After the save it lands on the product's edit page, and the product shows on the shop PLP and on its PDP (R29).
- The PDP shows the description as plain text (R30).
- `afterAll` deletes the created product through Prisma (D14).
  Verify: npx playwright test tests/e2e/admin-products.spec.ts => the test passes
