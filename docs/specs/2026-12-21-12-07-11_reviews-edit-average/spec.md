# Product reviews - Edit, delete and average

Issue #79, phase P2: the author edits or deletes their review, and every shopper sees a product's average rating and review count.

## Goal

After P1, a shopper who wrote a review cannot correct or withdraw it. Other shoppers see a product's reviews only by scrolling to the reviews section of the product page. They see no summary of the rating there or on the product list. With edit, delete and a visible average and count, authors control their own reviews and shoppers can judge a product at a glance.

## Requirements

- R1: The author can edit their review. The edited review passes the same validation as a new one: rating an integer 1-5, text 10-2000 characters after trimming, no title. The server rejects an edit as R14 states.
- R2: The "Twoja opinia" block shows the buttons "Edytuj" and "Usuń". [CHANGED - was: the block has no buttons]
- R3: "Edytuj" turns the "Twoja opinia" block into the same form used to write a review. The form is prefilled with the current rating and text and has the buttons "Zapisz zmiany" and "Anuluj".
- R4: After a successful save, the block shows the review again.
- R5: "Anuluj" returns the block to showing the review, with no changes.
- R6: "Usuń" deletes the review only after the author confirms in a dialog.
- R7: After deleting their review, the author can write a new one, because they are still eligible.
- R8: An edited review keeps showing its creation date and has no "edited" mark.
- R9: A product's average rating and review count are shown as 5 stars filled in proportion to the average, then the average with one decimal in the shop language format ("4,3" pl, "4.3" en), then the count with plural forms ("1 opinia", "3 opinie", "12 opinii" / "1 review", "12 reviews").
  - R9.1: on the product page under the price, as a link to the reviews section
  - R9.2: in the header of the reviews section, next to the title "Opinie"
  - R9.3: on the product list card between the product name and the price, in smaller text
- R10: A product without reviews shows no average or count anywhere, and its reviews section keeps saying "Brak opinii".
- R11: The average and the count include every visible review of the product, the viewer's own included, so every viewer sees the same numbers.
- R12: A unit test of the reviews-section data, with the repository mocked, covers its pagination cases. The integration test of the review list keeps only what the database shows.
  - R12.1: an invalid page value falls back to page 1
  - R12.2: a page beyond the last is clamped to the last
  - R12.3: a product with no reviews gives page 1 of 1
- R13: The product page test no longer has its duplicated comment or its duplicated mock of the reviews service.
- R14: The server rejects an edit or a delete of a review with a readable error. It does not check eligibility again, because eligibility cannot expire.
  - R14.1: without a session: UNAUTHORIZED (type auth), as for writing
  - R14.2: the user has no own review of this product: an error with a new code (PL "Nie masz opinii o tym produkcie")
  - R14.3: an inactive or missing product: REVIEW_PRODUCT_UNAVAILABLE, as for writing

## Out of scope

- A new sort or filter by rating on the product list. The sorts stay newest, price-asc and price-desc.
- Hiding reviews and the admin panel (P3). A review has no "hidden" field today, so in this phase every review is visible. Keeping an edited review hidden moves to P3.

## Must not change

- Everything P1 built: writing a review, the viewer states, the paged list, validation and rejections.
- The list on the product page keeps excluding the viewer's own review (R11 applies only to the average and count).
- The product page: gallery, price, add to cart, wishlist heart.
- The product list: filters, sorts, pagination, wishlist heart.

## Decisions

- D1: The author can both edit and delete their review. Rejected: delete only (3.2), no edit or delete (3.3).
- D2: Editing happens inside the "Twoja opinia" block (user decision 16.1). Rejected: a dialog with the form (16.2).
- D3: After an edit the review keeps its creation date. There is no "edited" mark and no new database column (user decision 17.1). Rejected: an `updatedAt` column showing "edytowano DD.MM.RRRR" (17.2).
- D4: The stars are filled in proportion to the average (decision 7.1). Rejected: stars rounded to whole or halves (7.2), no stars and only "4,3/5" (7.3).
- D5: Under the price, the average and count are a link to the reviews section (user decision 19.1). Rejected: plain text without a link (19.2).
- D6: The average and count include the viewer's own review (user decision 18.1). Rejected: excluding the viewer's own review from the average (18.2).
- D7: The average and count are computed live from the reviews, with one grouping query for the products on the page. The product table gets no new columns (decision 9.1). Rejected: denormalized columns updated in the same transaction (9.2).
- D8: The P1 test leftovers are cleaned up (user decision 20.1). Rejected: leave them (20.2).
- D9: Edit and delete are refused on an inactive or missing product, as writing is (user decision). Rejected: allowing edit and delete on an inactive product, with only the session and own-review checks.

## Constraints

- Every new shop text exists in Polish and English with the same leaf keys.

## Tests

The product page and the product list card are checked with component tests. The reviews service is checked with unit tests, with the repository mocked. Integration tests cover only what the database shows.

## Code

- features/reviews/components/own-review.tsx | the "Twoja opinia" block, without buttons | R2, R3, R4, R5, R6
- features/reviews/components/review-form.tsx | the form for writing a review | R1, R3
- features/reviews/actions/create-review.action.ts | `createReviewAction`: checks the session (UNAUTHORIZED), the schema, an active product by slug, an existing own review (REVIEW_ALREADY_EXISTS) and eligibility (REVIEW_NOT_ELIGIBLE), then inserts and calls `revalidatePath("/products/<slug>")` | R1, R6, R7, R14
- lib/errors/app-error.ts | the application errors | R14
- i18n/pl/common/errors.json | the Polish error texts | R14
- i18n/en/common/errors.json | the English error texts | R14
- components/ui/alert-dialog.tsx | the confirm dialog component | R6
- features/orders/transitions.ts | DELIVERED is a terminal status | R7
- prisma/schema.prisma:334-348 | `Review` has only `createdAt` | R8
- features/reviews/components/star-rating.tsx | the review stars component | R9
- app/products/[slug]/page.tsx:80 | the product page price, rendered with `formatMoney` | R9.1
- features/reviews/components/reviews-section.tsx | the reviews section, with section id `REVIEWS_SECTION_ID` (`#reviews`) | R9.1, R9.2, R10
- components/shared/product-card.tsx | the product list card, used only by the product list page | R9.3, R10
- app/products/(list)/page.tsx | the product list page, the only user of the product card | R9.3
- features/products/repositories/product.repository.ts:101-140 | the product list query uses Prisma `findMany`; price sorts load all matching rows into memory | R9.3, R11
- features/products/schemas.ts:85 | the product list sorts: newest, price-asc, price-desc | R9.3
- i18n/pl/reviews/reviews.json | the Polish review texts | R2, R3, R9
- i18n/en/reviews/reviews.json | the English review texts | R2, R3, R9
- i18n/keys.test.ts | requires the same leaf keys in Polish and English | R2, R3, R9
- tests/integration/review-list.integration.test.ts:131 | the pagination cases of `getReviewsSectionData` | R12
- features/reviews/services/review.service.test.ts | the existing unit test of the reviews service | R12
- app/products/[slug]/page.test.tsx:46-49 | a duplicated comment and `vi.mock(".../review.service")` | R13

## Phases

Shared by all phases:

- Eligibility, one review per product, content rules, display without author data, data lifecycle, language rule, unchanged seed and the out-of-scope list are as in I3-I19 above.
- The shop texts exist in Polish and English; the admin panel is Polish only, like the rest of the panel (`features/admin/CLAUDE.md`, `NAMESPACES_WITHOUT_EN = {"admin"}`).
- Average and count are computed only from visible reviews (issue #79 acceptance criterion).

### P1 - Writing and listing reviews (built)

- New review model with cascades on author and product, and the one-review-per-user-per-product rule.
- Eligibility check: own DELIVERED order containing any variant of the product (decision 1.1).
- "Opinie" section below the PDP grid: form for an eligible user, login info with return link for a guest, not-eligible info for a logged-in user without a delivered order (decision 2.1).
- Validation: rating integer 1-5, text 10-2000 characters after trimming, no title (decision 5.1).
- After writing: block "Twoja opinia" instead of the form, the own review not repeated in the list; no edit or delete yet (decision 11.1).
- Server rejects non-eligible user, a second review, an inactive or missing product, a guest.
- List of visible reviews newest first, 10 per page, `reviewsPage` URL parameter, "Brak opinii" when empty (decision 6.1).
- Review item shows stars, date, text and "Zweryfikowany zakup", no author data (decision 4.1).
- Texts in Polish and English (decision 13.1).

### P2 - Edit, delete and average

- The author can edit their review with the same validation (decision 3.1). Editing a review hidden by an admin keeps it hidden. Rejected: delete only (3.2), no edit or delete (3.3).
- The author can delete their review after confirming in a dialog, and can then write a new one (decisions 3.1, 11.1).
- The "Twoja opinia" block gets "Edytuj" and "Usuń" buttons (decision 11.1).
- Average and count (decision 7.1): 5 stars filled in proportion to the average, the average with one decimal in the shop language format ("4,3" pl, "4.3" en) and the count with plural forms ("1 opinia", "3 opinie", "12 opinii" / "1 review", "12 reviews"). Shown in the header of the reviews section and under the price on the PDP, and under the product name on the PLP card (`components/shared/product-card.tsx`). A product without visible reviews shows nothing on the PLP. Rejected: stars rounded to whole or halves (7.2), no stars, only "4,3/5" (7.3).
- Average and count are computed live from visible reviews with one grouping query for the products on the page, with no new columns on the product table (decision 9.1). Rejected: denormalized `ratingAverage`/`ratingCount` columns updated in the same transaction (9.2). Today the PLP query (`features/products/repositories/product.repository.ts:101-140`) uses Prisma `findMany`; price sorts load all matching rows into memory.
- No new sort or filter by rating on the PLP (decision 10.1); today's sorts are newest, price-asc, price-desc (`features/products/schemas.ts:85`).

### P3 - Moderation in the admin panel

- New admin section "Recenzje" added to the admin nav next to Dashboard, Products and Orders (`features/admin/components/admin-nav.tsx`) (decision 8.1).
- A table, newest first, 20 per page, with a filter All / Visible / Hidden; columns: product with a link to its shop page, rating, text, author email (visible only to the admin), date and status (decision 8.1). Admin lists are semantic server-rendered tables without TanStack Table (ARCHITECTURE.md line 362; example `app/admin/orders/(list)/page.tsx`).
- Buttons "Ukryj" and "Przywróć"; hiding can be undone (decision 8.1). Rejected: irreversible hiding (8.2), a hide button directly on the PDP for an admin (8.3).
- A hidden review disappears from the PDP list and from the average and count on the PDP and the PLP (issue #79 acceptance criterion).
- The author sees their hidden review in the "Twoja opinia" block marked "Ukryta przez moderację, niewidoczna dla innych" and cannot write a second one (decision 11.1). Rejected: the author does not see a hidden review and may write a new one (11.2).
- Admin actions start with `requireRole(["ADMIN"])` inside `toActionResult`; panel texts use `createLocaleTranslator("pl")` (`features/admin/CLAUDE.md`).
