Invoke the viber:spec-implementor skill to implement this plan.

# Product detail page (P1)

Spec: docs/\_specs/2026-12-01-15-09-23_product-detail-page/spec.md
Plan: C:/Users/Dell/.claude/plans/lazy-rolling-crescent-of-1e831ad7-321c-4558-8790-be77235754ae.md
Issue: #28

## Order

- Wave 1: T1, T2
- Wave 2: T3
- Wave 3: T4
- Wave 4: T5
- Wave 5: T6
- Wave 6: T7
- Wave 7: T8
- Wave 8: T9

## Tasks

### T1 - Move the list page and skeleton into a (list) route group

Delivers: The list at `/products` works as before, and its skeleton wraps the list only.
Covers: R12, D9
Files: -app/products/page.tsx, -app/products/loading.tsx, +app/products/(list)/page.tsx, +app/products/(list)/loading.tsx, tests/e2e/products.spec.ts
Blocked-by: none
TDD: none (refactor)
Tests: integration
Seam: the address `/products` | tests/e2e/products.spec.ts
Model: sonnet
DoD:

- `/products` is served by the page in `app/products/(list)`, its content unchanged.
- The list skeleton lives only in `app/products/(list)`, its content unchanged; no `page.tsx` or `loading.tsx` is left directly in `app/products`, and `app/products/error.tsx` stays where it is.
  Verify: npx playwright test tests/e2e/products.spec.ts => all tests pass, the file unchanged

### T2 - Extract the product image placeholder from the card

Delivers: The product card shows the same placeholder as before, now from a shared component.
Covers: R5
Files: components/shared/product-card.tsx, +components/shared/product-image-placeholder.tsx, components/shared/product-card.test.tsx
Blocked-by: none
TDD: none (refactor)
Tests: unit
Seam: `ProductCard` | components/shared/product-card.test.tsx
Model: sonnet
DoD:

- `ProductImagePlaceholder` renders the placeholder of a product without an image, and `ProductCard` renders it instead of its own markup, with the same icon and text.
  Verify: npx vitest run --project=unit components/shared/product-card.test.tsx => all tests pass, the file unchanged

### T3 - Open a product from the list on its own page

Delivers: Clicking a product on the list opens its page with brand, name and description.
Covers: R1, R9, R12, D2, D6
Files: +app/products/[slug]/page.tsx, +app/products/[slug]/page.test.tsx, features/products/repositories/product.repository.ts, +features/products/repositories/product.repository.find-by-slug.test.ts, features/products/services/product.service.ts, +features/products/services/product.service.get-by-slug.test.ts, +tests/integration/product-detail-repository.integration.test.ts, +tests/e2e/product-detail.spec.ts, features/products/repositories/product.repository.test.ts, features/products/services/product.service.test.ts, tests/integration/products-repository.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: `findBySlug(slug)`, `getBySlug(slug)`, the page component, the address `/products/{slug}` | features/products/repositories/product.repository.find-by-slug.test.ts, tests/integration/product-detail-repository.integration.test.ts, features/products/services/product.service.get-by-slug.test.ts, app/products/[slug]/page.test.tsx, tests/e2e/product-detail.spec.ts, features/products/repositories/product.repository.test.ts, features/products/services/product.service.test.ts, tests/integration/products-repository.integration.test.ts
UI: layout-spacing, mobile, typography
Model: sonnet
DoD:

- `findBySlug(slug)` returns the slug, name, brand and description of the product with that slug, also from the seeded database.
- `findBySlug(slug)` returns null for a slug that does not exist, also on the seeded database.
- `getBySlug(slug)` returns the product `findBySlug` gives.
- `getBySlug("nonexistent")` rejects with NEXT_NOT_FOUND when `findBySlug` gives null.
- The page shows what R1 names, and no brand element for a product without a brand.
- Clicking a product on the list opens `/products/{slug}` with its name as the h1; the list skeleton is not shown there and `app/products/[slug]` has no `loading.tsx` (R12).
  Verify: npx vitest run product.repository product-detail-repository products-repository product.service app/products/[slug]/page.test.tsx => every test of the seven files passes in projects unit and integration, the three existing files unchanged

### T4 - Show the product not-found page with status 404

Delivers: A product that cannot be shown gives its own not-found page with a link to the list.
Covers: R9, R10, R11, R15, D6, D8
Files: +app/products/[slug]/not-found.tsx, +i18n/pl/products/detail.json, i18n/messages.ts, features/products/repositories/product.repository.ts, features/products/repositories/product.repository.find-by-slug.test.ts, features/products/services/product.service.ts, features/products/services/product.service.get-by-slug.test.ts, tests/e2e/product-detail.spec.ts
Blocked-by: T3
TDD: required
Tests: integration
Seam: `findBySlug(slug)`, `getBySlug(slug)`, the address `/products/{slug}` | features/products/repositories/product.repository.find-by-slug.test.ts, features/products/services/product.service.get-by-slug.test.ts, tests/e2e/product-detail.spec.ts
UI: accessibility, layout-spacing, typography
Model: sonnet
DoD:

- `findBySlug` returns the product's `isActive` and its variants, an inactive product and one without variants included.
- `getBySlug` rejects with NEXT_NOT_FOUND for an inactive product.
- `getBySlug` rejects with NEXT_NOT_FOUND for a product without variants.
- A nonexistent slug shows the page of R10, its texts from `i18n/pl/products/detail.json`, registered in `i18n/messages.ts`.
- The response for a nonexistent slug has status 404 on a production build (R11).
  Verify: npx playwright test tests/e2e/product-detail.spec.ts => all tests pass, run with `CI` set on a fresh production build and a seeded database

### T5 - Show the starting variant's price and availability

Delivers: The product page shows the price and availability of the starting variant.
Covers: R6, R7, R15, D4
Files: +features/products/starting-variant.ts, +features/products/starting-variant.test.ts, features/products/repositories/product.repository.ts, features/products/repositories/product.repository.find-by-slug.test.ts, tests/integration/product-detail-repository.integration.test.ts, app/products/[slug]/page.tsx, app/products/[slug]/page.test.tsx, i18n/pl/products/detail.json
Blocked-by: T4
TDD: required
Tests: integration
Seam: the starting-variant function, `findBySlug(slug)`, the page component | features/products/starting-variant.test.ts, features/products/repositories/product.repository.find-by-slug.test.ts, tests/integration/product-detail-repository.integration.test.ts, app/products/[slug]/page.test.tsx
UI: color, layout-spacing, typography
Model: sonnet
DoD:

- The starting-variant function returns the cheapest variant with stock > 0, prices compared as numbers, even when a variant with stock 0 is cheaper.
- Among equally cheap variants with stock > 0 it returns the one with the lowest SKU.
- When every variant has stock 0 it returns the cheapest, on a tie the one with the lowest SKU.
- `findBySlug` returns each variant's SKU, stock and price as `Money`, also from the seeded database, no Decimal among them.
- The page shows the price of the starting variant.
- The page shows the availability text of R7 for stock > 0 and for stock 0, from `detail.json`, and never the number of pieces.
  Verify: npx vitest run starting-variant product.repository.find-by-slug product-detail-repository app/products/[slug]/page.test.tsx => every test of the four files passes in projects unit and integration

### T6 - Add the add-to-cart button to the product page

Delivers: The product page has a "Dodaj do koszyka" button, disabled when nothing is in stock.
Covers: R8, R15, D5
Files: app/products/[slug]/page.tsx, app/products/[slug]/page.test.tsx, i18n/pl/products/detail.json
Blocked-by: T5
TDD: required
Tests: unit
Seam: the page component | app/products/[slug]/page.test.tsx
UI: accessibility, components-states
Model: sonnet
DoD:

- The page shows the enabled button of R8, its text from `detail.json`, connected to no action, when the starting variant has stock > 0.
- The button is disabled when the starting variant has stock 0.
  Verify: npx vitest run --project=unit app/products/[slug]/page.test.tsx => all tests pass

### T7 - Show the product gallery

Delivers: The product page shows a large image, and clicking a thumbnail swaps it.
Covers: R2, R3, R4, R5, R15, D3, D7
Files: +features/products/components/product-gallery.tsx, +features/products/components/product-gallery.test.tsx, features/products/repositories/product.repository.ts, features/products/repositories/product.repository.find-by-slug.test.ts, tests/integration/product-detail-repository.integration.test.ts, app/products/[slug]/page.tsx, app/products/[slug]/page.test.tsx, i18n/pl/products/detail.json
Blocked-by: T2, T3, T4
TDD: required
Tests: integration
Seam: `findBySlug(slug)`, `ProductGallery`, the page component | features/products/repositories/product.repository.find-by-slug.test.ts, tests/integration/product-detail-repository.integration.test.ts, features/products/components/product-gallery.test.tsx, app/products/[slug]/page.test.tsx
UI: accessibility, components-states, layout-spacing, mobile
Model: sonnet
DoD:

- `findBySlug` returns the product's images in the order of R2, also from the seeded database.
- `ProductGallery` shows the first image large and a thumbnail for each image under it, in the given order.
- Clicking a thumbnail replaces the large image with that image; the thumbnails are reachable by keyboard and their labels come from `detail.json`.
- With 1 image the gallery shows no thumbnails.
- With 0 images the gallery shows `ProductImagePlaceholder`.
- The page shows the gallery with the product's images.
  Verify: npx vitest run product-gallery product.repository.find-by-slug product-detail-repository app/products/[slug]/page.test.tsx => every test of the four files passes in projects unit and integration

### T8 - Fail the product page on faulty variant attributes

Delivers: A product with a faulty variant shows the shared error page instead of its data.
Covers: R13, D10
Files: features/products/repositories/product.repository.ts, features/products/repositories/product.repository.find-by-slug.test.ts, features/products/services/product.service.get-by-slug.test.ts, tests/integration/product-detail-repository.integration.test.ts, app/products/[slug]/page.test.tsx, app/products/error.tsx
Blocked-by: T4
TDD: required
Tests: integration
Seam: `findBySlug(slug)`, `getBySlug(slug)`, the page component | features/products/repositories/product.repository.find-by-slug.test.ts, tests/integration/product-detail-repository.integration.test.ts, features/products/services/product.service.get-by-slug.test.ts, app/products/[slug]/page.test.tsx
Model: sonnet
DoD:

- `findBySlug` rejects when the `attributes` of one variant do not match `variantAttributesSchema`, and returns the parsed attributes of every variant when they all match.
- `findBySlug` resolves for every product on the list in the seeded database.
- `getBySlug` rejects with that error, not with NEXT_NOT_FOUND, and the page rejects with it too, so `app/products/error.tsx`, its content unchanged, is the page shown; `app/products/[slug]` has no `error.tsx`.
  Verify: npx vitest run product.repository.find-by-slug product-detail-repository product.service.get-by-slug app/products/[slug]/page.test.tsx => every test of the four files passes in projects unit and integration

### T9 - Set the product page's metadata

Delivers: The browser tab and the meta description of a product page name the product.
Covers: R14
Files: app/products/[slug]/page.tsx, app/products/[slug]/page.test.tsx, tests/e2e/product-detail.spec.ts
Blocked-by: T3
TDD: required
Tests: integration
Seam: `generateMetadata`, the address `/products/{slug}` | app/products/[slug]/page.test.tsx, tests/e2e/product-detail.spec.ts
Model: sonnet
DoD:

- `generateMetadata` reads the product through `getBySlug` and gives a description of exactly the first 160 characters of a longer product description, and the whole of a shorter one.
- The document title of an opened product page is exactly the title of R14, "DeskGear" in it once.
  Verify: npx vitest run --project=unit app/products/[slug]/page.test.tsx => all tests pass
