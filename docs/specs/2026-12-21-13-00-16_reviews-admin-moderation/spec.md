# Product reviews - moderation in the admin panel

Issue #79, phase P3: the admin hides and restores product reviews. Phases P1 and P2 are built.

## Goal

Shop customers can publish product reviews, but the shop has no way to take an inappropriate review out of view. Admins need a reviews section in the panel where they can hide a review and undo that, so that it stops showing on the product page and stops counting towards the rating. The author must still understand what happened to their own review.

## Requirements

- R1: The admin nav has a new section "Recenzje" next to Dashboard, Products and Orders.
- R2: The "Recenzje" section shows a table of reviews, newest first, 20 per page.
- R3: The table can be filtered by All / Visible / Hidden.
- R4: The table columns are: product with a link to its shop page, rating, text, author email (visible only to the admin), date and status.
- R5: The status column shows the review's visibility:
  - R5.1: a visible review: "Widoczna"
  - R5.2: a hidden review: "Ukryta", with the line "od DD.MM.RRRR, GG:MM" (the date and time it was hidden) under it
- R6: Asking for a page beyond the last one redirects to the last page.
- R7: The review text in the table is clamped to 3 lines, with a "Pokaż całość" button that expands it in place.
- R8: A review's row has a button that changes its visibility without asking for confirmation:
  - R8.1: a visible review's row: "Ukryj", which hides it
  - R8.2: a hidden review's row: "Przywróć", which makes it visible again
- R9: After a click, the row changes its status and its button ("Ukryj" to "Przywróć" and back) right away, and the filtered list refreshes after the change.
- R10: A failed hide or restore shows its error as a toast.
- R11: Hiding and restoring are refused for anyone who is not an admin:
  - R11.1: a logged-in non-admin gets FORBIDDEN
  - R11.2: a guest gets UNAUTHORIZED
- R12: A hidden review is left out of what the shop shows, and appears there again once restored:
  - R12.1: the reviews list on the product page
  - R12.2: the average and count on the product page
  - R12.3: the average and count on the product list card
- R13: The author sees their hidden review in the "Twoja opinia" block with a mark saying it is hidden by moderation:
  - R13.1: Polish: "Ukryta przez moderację, niewidoczna dla innych"
  - R13.2: English: "Hidden by moderation, not visible to others"
- R14: While their review is hidden, the author cannot write a second review of the same product.
- R15: Editing a hidden review keeps it hidden.
- R16: The "Twoja opinia" block of a hidden review shows only "Edytuj", no "Usuń".
- R17: The server rejects the author's delete of a hidden review with an error naming the moderation as the reason:
  - R17.1: Polish: "Nie można usunąć opinii ukrytej przez moderację"
  - R17.2: English: "A review hidden by moderation cannot be deleted"
- R18: The product page renders no empty wrapper around the rating summary for a product without reviews, so the stock line stays where it is. [CHANGED - was: an empty wrapper is always rendered, so the stock line moves 8px down when there are no reviews]

## Out of scope

- Search in the reviews list.
- Anything new about reviews on the admin dashboard.
- Moderation before publishing.
- Shop replies to reviews.
- A hide button on the product page for an admin.

## Must not change

- Everything P1 and P2 built: writing, editing and deleting an own visible review, the viewer states, the paged list, the average and count.
- The existing admin sections.

## Decisions

- D1: Hiding can be undone with "Przywróć". Rejected: irreversible hiding (8.2), a hide button directly on the product page for an admin (8.3).
- D2: The author sees their hidden review and cannot write a new one. Rejected: the author does not see a hidden review and may write a new one (11.2).
- D3: Hiding is stored as the moment it happened, empty meaning visible; restoring clears it. Rejected: a hidden flag without a date (21.2).
- D4: The author cannot delete a hidden review (R16, R17). Rejected: allowing the delete and hiding the author's next review automatically (22.2); no restriction (22.3).
- D5: The text in the admin table is clamped with in-place expansion (R7). Rejected: full text without clamping (23.2).
- D6: Hiding and restoring take effect without a confirm dialog (R8). Rejected: a confirm dialog for hiding only (24.2).
- D7: The admin dashboard gets nothing new about reviews. Rejected: a dashboard tile with the count of reviews from the last 7 days (25.2).
- D8: The status column labels both states and gives the hiding date and time (R5). Rejected: an empty cell for a visible review and only "Ukryta DD.MM.RRRR" for a hidden one.
- D9: The English hidden mark is the one in R13. Rejected: "Hidden by a moderator and not visible to other shoppers".
- D10: The delete error names the moderation as the reason (R17). Rejected: "Tej opinii nie można usunąć" / "This review cannot be deleted".

## Contracts

New nullable column on `Review`:

```
hiddenAt  DateTime?   // null = visible; a timestamp = hidden since then
```

## Constraints

- The migration is applied to the database configured locally, which is shared with production, as in P1 (the user approved building #79 on that database).
- Admin lists are semantic server-rendered tables without TanStack Table.
- The admin panel is Polish only; its dates use the Polish date format.
- Shop texts (the hidden mark of R13, the error of R17) exist in Polish and English with the same keys.

## Tests

The existing i18n key test checks that the Polish and English shop texts have the same leaf keys.

## Code

- features/admin/components/admin-nav.tsx | LINKS for ROUTES.ADMIN, ROUTES.ADMIN_PRODUCTS and ROUTES.ADMIN_ORDERS | R1
- lib/routes.ts | ROUTES.ADMIN, ROUTES.ADMIN_PRODUCTS ("/admin/products"), ROUTES.ADMIN_ORDERS ("/admin/orders") | R1
- i18n/pl/admin/admin.json | nav labels `admin.nav.*`; admin is Polish only, no EN file | R1, R2, R3, R4, R5, R7, R8
- ARCHITECTURE.md:362 | admin lists are semantic server-rendered tables without TanStack Table | R2
- app/admin/orders/(list)/page.tsx | async server component calling the service directly, filters parsed from searchParams, `createLocaleTranslator("pl")`, `AdminPagination`, a page beyond the last redirects to the last | R2, R3, R6
- features/admin/components/admin-pagination.tsx | `AdminPagination` | R2, R6
- features/admin/CLAUDE.md | admin actions start with `requireRole(["ADMIN"])` inside `toActionResult` | R11
- features/admin/actions/change-order-status.action.ts | example admin action | R8, R11
- prisma/schema.prisma:334 | model Review, no visibility field | R5, R8
- features/reviews/repositories/review.repository.ts:16 | `findByProduct`, no visibility filter | R12
- features/reviews/repositories/review.repository.ts:30 | `countByProduct`, no visibility filter | R12
- features/reviews/repositories/review.repository.ts:41 | `findRatingsByProducts`, one `groupBy`, no visibility filter | R12
- features/reviews/repositories/review.repository.ts:59 | `findOwnReview` returns the own review with `LIST_SELECT` (no visibility field) | R13, R16
- features/reviews/repositories/review.repository.ts:104 | `updateOwnReview` updates rating and text only | R15
- features/reviews/repositories/review.repository.ts:115 | `deleteOwnReview` | R17
- features/reviews/services/review.service.ts:139 | `deleteReview` deletes the own review through `deleteOwnReview` | R17
- features/reviews/components/own-review.tsx | the "Twoja opinia" block | R13, R16
- i18n/\*/common/errors.json | error texts in PL and EN | R17
- i18n/keys.test.ts | checks the same leaf keys in PL and EN | R13, R17
- app/products/[slug]/page.tsx:84 | always renders `<div>` around `<RatingSummary rating={reviews.rating} .../>` inside `<div className="mt-6 flex flex-col gap-2">` | R18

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

### P2 - Edit, delete and average (built)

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
