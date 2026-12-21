Invoke the viber:spec-implementor skill to implement this plan.

# Product reviews - Edit, delete and average

Spec: docs/\_specs/2026-12-21-12-07-11_reviews-edit-average/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #79

## Order

- Wave 1: T1, T2
- Wave 2: T3
- Wave 3: T4
- Wave 4: T5
- Wave 5: T6

## Tasks

### T1 - Move review pagination cases to the service unit test

Delivers: The pagination cases of the reviews-section data are proven by a unit test with the repository mocked, the review list integration test keeps only what the database shows, and the product page test has no duplicated comment or mock.
Covers: R12, R13, D8
Files: features/reviews/services/review.service.test.ts, tests/integration/review-list.integration.test.ts, app/products/[slug]/page.test.tsx
Blocked-by: none
TDD: none (refactor)
Tests: integration
Seam: getReviewsSectionData, ProductPage | features/reviews/services/review.service.test.ts, tests/integration/review-list.integration.test.ts, app/products/[slug]/page.test.tsx
Model: sonnet
DoD:

- `review.service.test.ts` proves with the repository mocked that `getReviewsSectionData` turns an invalid page value into page 1 (R12.1), clamps a page beyond the last to the last (R12.2) and gives page 1 of 1 for a product with no reviews (R12.3).
- `review-list.integration.test.ts` no longer holds the pagination cases (lines 221-245) and its remaining cases still pass against the database (R12).
- `app/products/[slug]/page.test.tsx` has one comment and one `vi.mock` of the reviews service where lines 46-49 had them twice, and its cases still pass (R13).
  Verify: npx vitest run features/reviews/services/review.service.test.ts tests/integration/review-list.integration.test.ts app/products/[slug]/page.test.tsx => all tests pass

### T2 - Add the error for a user without an own review

Delivers: The application has an error for "the user has no own review of this product" with its Polish and English text, ready for edit and delete to throw.
Covers: R14
Files: lib/errors/app-error.ts, i18n/pl/common/errors.json, i18n/en/common/errors.json
Blocked-by: none
TDD: none (shape)
Tests: unit
Seam: AppErrors | i18n/keys.test.ts
Model: haiku
DoD:

- `lib/errors/app-error.ts` has a new code and an `AppErrors` factory for R14.2.
- `i18n/pl/common/errors.json` holds "Nie masz opinii o tym produkcie" under the new code and `i18n/en/common/errors.json` its English text under the same leaf key.
  Verify: npx vitest run i18n/keys.test.ts => all tests pass

### T3 - Edit own review inside the Twoja opinia block

Delivers: The author clicks "Edytuj" in the "Twoja opinia" block, changes rating and text in the prefilled form and saves them or cancels, and the server refuses an edit it must not accept.
Covers: R1, R2, R3, R4, R5, R8, R14, D1, D2, D3, D9
Files: features/reviews/schemas.ts, features/reviews/repositories/review.repository.ts, features/reviews/services/review.service.ts, features/reviews/services/review.service.test.ts, +features/reviews/actions/update-review.action.ts, features/reviews/components/review-form.tsx, features/reviews/components/review-form.test.tsx, features/reviews/components/own-review.tsx, +features/reviews/components/own-review.test.tsx, features/reviews/components/reviews-section.tsx, i18n/pl/reviews/reviews.json, i18n/en/reviews/reviews.json, +tests/integration/review-edit-delete.integration.test.ts, tests/e2e/reviews.spec.ts
Blocked-by: T2
TDD: required
Tests: integration
Seam: updateReview, updateReviewAction, ReviewForm, OwnReview | features/reviews/services/review.service.test.ts, features/reviews/components/review-form.test.tsx, features/reviews/components/own-review.test.tsx, tests/integration/review-edit-delete.integration.test.ts
UI: accessibility, forms, states
Model: sonnet
DoD:

- The "Twoja opinia" block shows an "Edytuj" button (R2).
- "Edytuj" turns the block into the review form prefilled with the current rating and text, with "Zapisz zmiany" and "Anuluj" (R3).
- The reviews section passes the product slug to the "Twoja opinia" block, so its edit form can send it to `updateReviewAction` (no test).
- The form in edit mode rejects a rating or text outside R1's rules with the same field errors as a new review (R1).
- After a successful save the block shows the review again (R4).
- "Anuluj" returns the block to the review with no changes and calls no action (R5).
- `updateReview` rejects an inactive or missing product with REVIEW_PRODUCT_UNAVAILABLE (R14.3) and a user without an own review of the product with the T2 error (R14.2), and checks no eligibility (R14).
- `updateReviewAction` without a session returns UNAUTHORIZED of type auth (R14.1).
- An edit through `updateReviewAction` on the real database stores the new rating and trimmed text, keeps the review's `createdAt` (R8) and revalidates the product page.
- The texts "Edytuj", "Zapisz zmiany" and "Anuluj" exist in `i18n/pl/reviews/reviews.json` and `i18n/en/reviews/reviews.json` under the same leaf keys (no test).
- `tests/e2e/reviews.spec.ts` line 163 asserts the "Twoja opinia" block has an "Edytuj" button instead of no buttons (no test).
  Verify: npx vitest run features/reviews/services/review.service.test.ts features/reviews/components/review-form.test.tsx features/reviews/components/own-review.test.tsx tests/integration/review-edit-delete.integration.test.ts i18n/keys.test.ts => all tests pass

### T4 - Delete own review after confirming in a dialog

Delivers: The author clicks "Usuń" in the "Twoja opinia" block, confirms in a dialog, the review is gone and the form to write a new one is shown, and the server refuses a delete it must not accept.
Covers: R2, R6, R7, R14, D1, D9
Files: features/reviews/schemas.ts, features/reviews/repositories/review.repository.ts, features/reviews/services/review.service.ts, features/reviews/services/review.service.test.ts, +features/reviews/actions/delete-review.action.ts, features/reviews/components/own-review.tsx, features/reviews/components/own-review.test.tsx, i18n/pl/reviews/reviews.json, i18n/en/reviews/reviews.json, tests/integration/review-edit-delete.integration.test.ts, tests/e2e/reviews.spec.ts
Blocked-by: T2, T3
TDD: required
Tests: integration
Seam: deleteReview, deleteReviewAction, OwnReview | features/reviews/services/review.service.test.ts, features/reviews/components/own-review.test.tsx, tests/integration/review-edit-delete.integration.test.ts
UI: accessibility, overlays, states
Model: sonnet
DoD:

- The "Twoja opinia" block shows a "Usuń" button beside "Edytuj" (R2).
- "Usuń" opens a confirm dialog built on `components/ui/alert-dialog.tsx`; only confirming calls the delete action, cancelling leaves the review (R6).
- `deleteReview` rejects an inactive or missing product with REVIEW_PRODUCT_UNAVAILABLE (R14.3) and a user without an own review of the product with the T2 error (R14.2), and checks no eligibility (R14).
- `deleteReviewAction` without a session returns UNAUTHORIZED of type auth (R14.1).
- A delete through `deleteReviewAction` on the real database removes the review and revalidates the product page, after which `getReviewsSectionData` gives the author the `eligible` state and `createReview` stores a new review (R7).
- The texts "Usuń" and the confirm dialog exist in `i18n/pl/reviews/reviews.json` and `i18n/en/reviews/reviews.json` under the same leaf keys (no test).
- `tests/e2e/reviews.spec.ts` asserts the "Twoja opinia" block has the buttons "Edytuj" and "Usuń" (no test).
  Verify: npx vitest run features/reviews/services/review.service.test.ts features/reviews/components/own-review.test.tsx tests/integration/review-edit-delete.integration.test.ts i18n/keys.test.ts => all tests pass

### T5 - Show average rating and count on the product page

Delivers: The product page shows the product's average rating and review count under the price as a link to the reviews section and in the reviews section header, and nothing of it for a product without reviews.
Covers: R9, R10, R11, D4, D5, D6, D7
Files: features/reviews/repositories/review.repository.ts, features/reviews/services/review.service.ts, features/reviews/services/review.service.test.ts, features/reviews/components/star-rating.tsx, +features/reviews/components/rating-summary.tsx, +features/reviews/components/rating-summary.test.tsx, features/reviews/components/reviews-section.tsx, app/products/[slug]/page.tsx, app/products/[slug]/page.test.tsx, i18n/pl/reviews/reviews.json, i18n/en/reviews/reviews.json, tests/integration/review-list.integration.test.ts
Blocked-by: none
TDD: required
Tests: integration
Seam: RatingSummary, getReviewsSectionData, ProductPage | features/reviews/components/rating-summary.test.tsx, features/reviews/services/review.service.test.ts, app/products/[slug]/page.test.tsx, tests/integration/review-list.integration.test.ts
UI: accessibility, icons, typography
Model: sonnet
DoD:

- `RatingSummary` renders 5 stars filled in proportion to the average (D4), the average with one decimal as "4,3" in pl and "4.3" in en, and the count with plural forms "1 opinia", "3 opinie", "12 opinii" / "1 review", "12 reviews" (R9).
- `RatingSummary` renders nothing for a product without reviews (R10).
- `getReviewsSectionData` returns the product's average and count with the viewer's own review included, while its list and total still exclude it (R11).
- The product page shows the summary under the price as a link to `#reviews` (R9.1, D5) and nothing there for a product without reviews (R10).
- The reviews section shows the summary next to the title "Opinie" (R9.2) and, for a product without reviews, no summary and still "Brak opinii" (R10).
- On the real database the section data of a product gives the average and count of all its reviews, the viewer's own included, from one grouping query (R11, D7), and none for a product without reviews (R10).
- The average and count texts with Polish and English plural forms exist in `i18n/pl/reviews/reviews.json` and `i18n/en/reviews/reviews.json` under the same leaf keys (no test).
  Verify: npx vitest run features/reviews/components/rating-summary.test.tsx features/reviews/services/review.service.test.ts app/products/[slug]/page.test.tsx tests/integration/review-list.integration.test.ts i18n/keys.test.ts => all tests pass

### T6 - Show average rating and count on the product list card

Delivers: Each product list card shows the product's average rating and review count between its name and its price in smaller text, and nothing of it for a product without reviews.
Covers: R9, R10, R11, D7
Files: features/products/repositories/product.repository.ts, features/products/repositories/product.repository.test.ts, tests/integration/products-repository.integration.test.ts, components/shared/product-card.tsx, components/shared/product-card.test.tsx, app/products/(list)/page.test.tsx
Blocked-by: T5
TDD: required
Tests: integration
Seam: findMany, ProductCard | features/products/repositories/product.repository.test.ts, components/shared/product-card.test.tsx, app/products/(list)/page.test.tsx, tests/integration/products-repository.integration.test.ts
UI: accessibility, cards, typography
Model: sonnet
DoD:

- `findMany` returns each `ProductListItem` with its average and count, fetched by one grouping query for the products on the page, on the newest and on the price sort paths (R9.3, D7).
- On the real database the list items carry the average and count of all reviews of each product (R11) and none for a product without reviews (R10).
- The product card shows the T5 summary between the product name and the price in smaller text (R9.3).
- The product card of a product without reviews shows no summary (R10).
- The `makeProduct` fixture of `app/products/(list)/page.test.tsx` carries the rating fields and the list page still passes them to the card (R9.3).
  Verify: npx vitest run features/products/repositories/product.repository.test.ts components/shared/product-card.test.tsx app/products/(list)/page.test.tsx tests/integration/products-repository.integration.test.ts => all tests pass
