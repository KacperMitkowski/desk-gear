Invoke the viber:spec-implementor skill to implement this plan.

# #79 Product reviews P1: writing and listing reviews on the product page

Spec: docs/\_specs/2026-12-21-10-40-27_product-reviews/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #79

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4

## Tasks

### T1 - Add the Review model with cascades and CHECK constraints

Delivers: A review is stored for a user and a product, and disappears together with its author's account or its product.
Covers: R16, R17, D7
Files: prisma/schema.prisma, ARCHITECTURE.md, +tests/integration/review-cascade.integration.test.ts
Blocked-by: none
TDD: none (shape)
Tests: integration
Seam: prisma.review | tests/integration/review-cascade.integration.test.ts
Model: haiku
DoD:

- `prisma/schema.prisma` has a `Review` model (userId, productId, rating, text, createdAt; unique userId+productId) with back-relations on `User` and `Product`, and the CHECK comment block at the top lists the new rating 1-5 and text length constraints (no test).
- A new stamped migration folder under `prisma/migrations` creates the review table and adds the rating and text-length CHECK constraints as raw SQL, as `20261218120000_add_order_locale` does; the coder reports it in `FILES:` (no test).
- R16.1: deleting a user deletes their reviews; reviews of other users stay.
- R16.2: deleting a product deletes its reviews; reviews of other products stay.
- R17: after a product is set inactive its reviews stay stored, `getBySlug` of its slug calls `notFound()` and the product list query does not return it.
- ARCHITECTURE.md shows `Review` in the ERD (lines 505-512, 668) and in the schema copy near line 933 (no test).
  Verify: npx vitest run --project=integration tests/integration/review-cascade.integration.test.ts => all tests pass

### T2 - Show the reviews section with a paged list on the product page

Delivers: Everyone sees an "Opinie" section below the product grid listing visible reviews newest first, 10 per page, or "Brak opinii" when there are none.
Covers: R6, R11, R12, R13, R14, R15, D3, D5, D6
Files: +features/reviews/constants.ts, +features/reviews/repositories/review.repository.ts, +features/reviews/services/review.service.ts, +features/reviews/components/reviews-section.tsx, +features/reviews/components/review-item.tsx, +features/reviews/components/review-item.test.tsx, +features/reviews/components/star-rating.tsx, app/products/[slug]/page.tsx, app/products/[slug]/page.test.tsx, +i18n/pl/reviews/reviews.json, +i18n/en/reviews/reviews.json, i18n/messages.ts, ARCHITECTURE.md, +tests/integration/review-list.integration.test.ts, +tests/e2e/reviews.spec.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: getReviewsSectionData, ReviewItem, ProductPage | tests/integration/review-list.integration.test.ts, features/reviews/components/review-item.test.tsx, app/products/[slug]/page.test.tsx, tests/e2e/reviews.spec.ts
UI: accessibility, icons, layout-spacing, states, typography
Model: sonnet
DoD:

- R6: the product page renders the "Opinie" section below the existing two-column grid; gallery, price, add to cart and wishlist heart render as before.
- R11: `getReviewsSectionData` returns the product's reviews newest first, 10 per page, for the page number read from the `reviewsPage` search parameter, and the section shows `Pagination` links carrying `reviewsPage`.
- R14: reviews are returned regardless of the shop language and their text comes back exactly as stored.
- R12: with no reviews the section shows "Brak opinii" / "No reviews yet".
- R13: `ReviewItem` shows the rating as stars, the date via `formatDate` in the shop locale, the text and "Zweryfikowany zakup" / "Verified purchase", and no author data; the list query selects no author fields.
- R15: the `reviews` namespace is registered in `i18n/messages.ts` for both languages and `i18n/keys.test.ts` passes with the new PL and EN files.
- The roadmap entry "Reviews/ratings" in ARCHITECTURE.md (line 3167) is marked in progress (no test).
  Verify: npx vitest run tests/integration/review-list.integration.test.ts features/reviews/components/review-item.test.tsx app/products/[slug]/page.test.tsx i18n/keys.test.ts => all tests pass

### T3 - Show each viewer their reviews-section state

Delivers: A guest sees who can review with a login link back to the product, a logged-in non-eligible user sees that only a customer who received the product can review, and an author sees their "Twoja opinia" block, not repeated in the list.
Covers: R1, R7, R8, R15, D1, D9
Files: features/reviews/repositories/review.repository.ts, features/reviews/services/review.service.ts, +features/reviews/services/review.service.test.ts, features/reviews/components/reviews-section.tsx, +features/reviews/components/own-review.tsx, i18n/pl/reviews/reviews.json, i18n/en/reviews/reviews.json, tests/integration/review-list.integration.test.ts, tests/e2e/reviews.spec.ts
Blocked-by: T2
TDD: required
Tests: integration
Seam: getReviewsSectionData | tests/integration/review-list.integration.test.ts, features/reviews/services/review.service.test.ts, tests/e2e/reviews.spec.ts
UI: accessibility, states
Model: sonnet
DoD:

- R1: on the real database the repository eligibility query is true only when one of the user's own orders has status DELIVERED and contains any variant of the product; a guest order with the same email and a non-DELIVERED own order do not count.
- R8: on the real database the list of other reviews excludes the viewer's own review and the own-review query returns it.
- R1: with a mocked repository, `getReviewsSectionData` reports a CUSTOMER or ADMIN user as eligible exactly when the eligibility query is true.
- R7: with a mocked repository, `getReviewsSectionData` returns the viewer state guest without a session, not eligible for a logged-in user the query rejects, eligible for an eligible user without a review, and has-review with that review for a user who has one.
- R7.2: for a viewer without a session the section shows who can add a review and a login link whose `callbackUrl` is this product page.
- R7.3: for a logged-in user who is not eligible the section shows that a review can be added by a customer who received this product.
- R8: for a user with a review the section shows the "Twoja opinia" / "Your review" block with their review at the top, without edit or delete buttons.
- R15: the new texts exist in PL and EN with the same leaf keys and `i18n/keys.test.ts` passes.
  Verify: npx vitest run tests/integration/review-list.integration.test.ts features/reviews/services/review.service.test.ts i18n/keys.test.ts => all tests pass

### T4 - Write a review from the product page

Delivers: An eligible user without a review fills a rating and text on the product page and sees their review in the "Twoja opinia" block; invalid or forbidden attempts get readable errors.
Covers: R2, R3, R4, R5, R7, R9, R10, R15, D2, D4
Files: features/reviews/constants.ts, +features/reviews/schemas.ts, features/reviews/repositories/review.repository.ts, features/reviews/services/review.service.ts, +features/reviews/actions/create-review.action.ts, +features/reviews/components/review-form.tsx, +features/reviews/components/review-form.test.tsx, features/reviews/components/reviews-section.tsx, lib/errors/app-error.ts, i18n/pl/common/errors.json, i18n/en/common/errors.json, i18n/pl/reviews/reviews.json, i18n/en/reviews/reviews.json, +tests/integration/review-create.integration.test.ts, tests/e2e/reviews.spec.ts
Blocked-by: T3
TDD: required
Tests: integration
Seam: createReviewAction, ReviewForm | tests/integration/review-create.integration.test.ts, features/reviews/components/review-form.test.tsx, tests/e2e/reviews.spec.ts
Hard: concurrency - two simultaneous submissions by one user for one product: the create maps the unique-constraint violation (P2002) on userId+productId to the same already-reviewed AppError
UI: accessibility, forms, icons, states
Model: opus
DoD:

- R7.1: for an eligible user without a review the section shows a form with a 1-5 rating picker and a text field.
- The action called by an eligible user with a valid rating and text stores the review with the text trimmed and revalidates the product page.
- R3, R4: a rating outside the integers 1-5 or a text shorter than 10 or longer than 2000 characters after trimming is rejected as `validation` with field errors; the schema has no title field.
- R5: the form shows readable PL and EN messages for a missing rating and a too short or too long text, client-side and from server field errors.
- R9.1: a user who is not eligible is rejected with a readable error.
- R9.2, R2: a second review of the same product by the same user is rejected with a readable error and no second row is stored.
- R9.2, R2: a create that hits the unique-constraint violation on userId+productId is rejected with the same already-reviewed readable error, not an unexpected server error.
- R9.3: a review of an inactive or missing product is rejected with a readable error.
- R10: a call without a session is rejected as `auth` unauthorized.
- R15: the new error codes and form texts exist in PL and EN and `i18n/keys.test.ts` passes.
  Verify: npx vitest run tests/integration/review-create.integration.test.ts features/reviews/components/review-form.test.tsx i18n/keys.test.ts => all tests pass
