# Product detail page (P1 - Strona produktu)

Phase P1 of issue #28 "PDP: szczegóły produktu + variant picker" (https://github.com/KacperMitkowski/desk-gear/issues/28), branch `feature/task.28`.

## Goal

Shoppers have no page for a single product: the product card on the list already links to a product address, but nothing is there. They cannot see a product's gallery, price, availability and description, and they have no "add to cart" call to action.

## Requirements

- R1: Any product from the list opens at `/products/{slug}` and shows its brand (when it has one), its name as the h1 and its description. [CHANGED - was: the address is an unmatched route]
- R2: The gallery shows one large image and, under it, a row of thumbnails; the primary image comes first, the rest follow by `position`.
- R3: Clicking a thumbnail replaces the large image with that image.
- R4: A product with 1 image shows no thumbnails.
- R5: A product with 0 images shows the same placeholder as the product card.
- R6: The page shows the price and availability of the starting variant: the cheapest variant with stock > 0 (tie: lowest SKU); when every variant has stock 0, the cheapest variant (tie: lowest SKU).
- R7: Availability reads "W magazynie" for stock > 0 and "Brak w magazynie" for stock 0; the number of pieces is never shown.
- R8: The page has a button "Dodaj do koszyka" that saves nothing and is disabled when the starting variant (R6) has stock 0.
- R9: A slug that does not exist, belongs to an inactive product (`isActive` false) or belongs to a product without variants gives not found.
- R10: Not found (R9) shows the product's own not-found page: the message "Produkt nie istnieje" and a link to `/products`.
- R11: Not found (R9) responds with HTTP status 404 on a production build.
- R12: The list skeleton does not appear on the product page, and the product page has no loading state of its own.
- R13: A variant whose `attributes` JSON does not match `variantAttributesSchema` results in an error, and the error page shared by the list and the product page is shown.
- R14: The page's metadata title is "{nazwa} | DeskGear" and its metadata description is the first 160 characters of the product description.
- R15: Texts of the page are Polish and live with the Polish product translations, in their own `detail` file.

## Out of scope

- The cart (#29).
- A quantity field.
- The SKU on the page.
- Breadcrumbs (offered to the user and rejected).
- The selected variant in the URL, `?variant={SKU}` (offered to the user and rejected).
- Zooming and swiping images.
- The variant picker (P2) and the seed change (P3).
- ARCHITECTURE.md (see D2).
- The database schema (see D7).

## Must not change

- The list at its address `/products`, with its filters, sorting, pagination, skeleton and error page.
- Existing unit, integration and E2E tests. The existing product service unit test mocks the repository with a factory that lists only `findMany` and `getFilterOptions`.

## Decisions

- D1: Issue #28 is built in three phases and this change covers P1 only; rejected: everything at once, because there are more than 10 behaviours.
- D2: The page lives under `/products` as the route `products/[slug]`, because the list works there, cards link there and the repository has no `src` directory; rejected: moving the list and the product page to `/shop`, as the issue text and ARCHITECTURE.md say, and also correcting the addresses in ARCHITECTURE.md.
- D3: The gallery only swaps the large image; rejected: the same plus a full-screen preview on click of the large image.
- D4: A starting variant determines the price and availability on entry; rejected: nothing selected at start with "od {lowest price}" shown.
- D5: The button is not connected to any action, because #29 will connect it; rejected: a "coming soon" toast, and a working add to cart (server action, guest cookie, database write).
- D6: The service `getBySlug(slug)` calls `notFound()` from `next/navigation` in the cases of R9 (ADR-017), the page has no try/catch, and the repository `findBySlug(slug)` returns the product or null. The no-variants case is included because the list hides such products too.
- D7: Images are not linked to variants; rejected: a migration adding an optional `variantId` to `ProductImage`, because the image files are not described by variant and the seed assignment would be arbitrary. The issue's criterion "and the image, if the variant has its own" therefore applies to no data.
- D8: The response status must be a real 404; rejected: leaving the files in place and accepting status 200 with noindex. Today the list's loading state would also wrap the product page, and per the Next.js docs a streamed response has status 200 even after `notFound()`.
- D9: For R11 and R12 the list's page and loading state move to a `(list)` route group under `products`, while the error page stays where it is.
- D10: Faulty variant attributes fail the page (R13); rejected: skipping the faulty variant and giving 404 when none is left.

## Constraints

- Prisma Decimal does not reach client components; the repository maps it to `Money`, as the list DTO does.
- Reads, including those for the metadata produced by `generateMetadata`, go through the service; the page's read is a Server Component calling it directly, with no Server Action.
- No `generateStaticParams`: CI's build job has no database (inferred by exploration, not tested).

## Tests

- Vitest project `unit` (jsdom): the service, with `next/navigation` mocked, for every case of R9 (`getBySlug('nonexistent')` rejects with NEXT_NOT_FOUND); the repository's `findBySlug`; the gallery component.
- Vitest project `integration` (node, real seeded database): the repository's `findBySlug`.
- Playwright E2E, run by CI against a production build on a seeded database: opening the product page from the list, and R10 with R11 for a nonexistent slug.

This coverage was decided by the user; rejected: only the two tests named in the issue.

## Phases

Shared facts:

- Issue #28. Address `/products/{slug}`, page under `app/products/[slug]`. ARCHITECTURE.md unchanged.
- No database schema change: images are not linked to variants.
- Starting variant: the cheapest with stock > 0 (tie: lowest SKU). When all have stock 0: the cheapest (tie: lowest SKU).
- Out of scope: cart (#29), quantity field, SKU on the page, breadcrumbs, selection in the URL, image zoom and swipe.
- Assumed, not binding: all variants of one product have the same `categoryType`.

### P1 - Strona produktu

- A product from the list opens at `/products/{slug}`: brand (if any), name (h1), description.
- Gallery: large image and thumbnails, primary first, then by `position`; clicking a thumbnail replaces the large image.
- 1 image: no thumbnails. 0 images: the placeholder of the product card.
- Price of the starting variant, "W magazynie" (stock > 0) or "Brak w magazynie" (0), no piece count.
- Button "Dodaj do koszyka" saves nothing and is disabled at stock 0.
- Missing slug, inactive product or no variants: `notFound()` in the service, status 404, own page "Produkt nie istnieje" with a link to `/products`; status verified on a production build.
- A variant with attributes not matching the schema: error and `error.tsx`.
- Metadata: "{nazwa} | DeskGear", description is the first 160 characters of the product description.
- List `page.tsx` and `loading.tsx` in `app/products/(list)/`, list unchanged; PDP without `loading.tsx`, `error.tsx` shared.
- Tests: service (nonexistent, inactive, no variants), `findBySlug` (unit and integration), gallery, E2E for opening from the list and for 404 with the link.

### P2 - Variant picker

- Hook `useVariantSelection` receives the variants as a prop from the RSC. One button group per attribute depending on `categoryType`, Polish labels in `i18n/pl/products/detail.json`, technical values (TKL, IPS, 1TB) not translated.
- The starting variant is selected on entry.
- A value is disabled when no variant with it has stock > 0.
- Clicking a value selects an in-stock variant with that value that keeps the most other selected attributes (tie: cheapest, then lowest SKU).
- Values outside the current combination are clickable but dimmed.
- An attribute with one value is text, for example "Kolor: Czarny", in the place of the groups.
- Changing the variant changes the price, availability and button.
- All stocks 0: options and button disabled, price and "Brak w magazynie" visible.
- Tests: hook and component test of the picker.

### P3 - Seed

- Unique full grids 2x2 or 2x3 (4 or 6 variants, random per product), other attributes fixed per product: keyboards layout x switch; mice, headphones and microphones connectivity x color; monitors diagonal x refresh rate; drives capacity x interface; cables length x color; chairs color x armrests; t-shirts size x color. Desk accessories: 4 colors (4 variants).
- Price: the product's base price x 0.85-1.15 per variant; V1 and V3 of one product always differ in price.
- Stock: V1 and V3 1-50, V2 0, V4-V6 0-50.
- After the orders are created, the seed deletes variants of seeded products whose SKU it did not generate, if no cart or order contains them; the others get stock 0.
- Seeded orders draw only from generated SKUs, in SKU order.
- Test: E2E changing the variant changes the price.
