# Outcome: Product reviews - Edit, delete and average

Issue: #79

## Summary

Delivered: R1, R3, R4, R5 (edit own review inside the "Twoja opinia" block with the same validation, "Zapisz zmiany" and "Anuluj"); R2, R6, R7 (the "Edytuj" and "Usuń" buttons, delete after confirming in a dialog, then the author can write a new review); R8 (creation date kept, no "edited" mark); R9, R11 (average as proportional stars, one-decimal average and plural count, on the product page under the price as a link, in the reviews section header and on the product list card, own review included); R10 (nothing shown for a product without reviews, "Brak opinii" kept); R12, R13 (pagination cases moved to the service unit test, test leftovers cleaned); R14 (UNAUTHORIZED, new REVIEW_NOT_FOUND, REVIEW_PRODUCT_UNAVAILABLE). All 6 tasks done, tests PASS.
Not delivered: none
Spec drift: none
Next: one finding from the T5 review stands. On the product page, `app/products/[slug]/page.tsx:84` renders an empty wrapper `<div>` around `RatingSummary` even for a product without reviews. It adds an extra `gap-2` and moves the stock line 8px down, which touches R10 and the "Must not change" price block. Fix: render the wrapper only when `reviews.rating` is set, or drop the wrapper. Nothing else is left.

## Tasks

- T1 - Move review pagination cases to the service unit test: done ac403c7
- T2 - Add the error for a user without an own review: done 0b7c72f
- T3 - Edit own review inside the Twoja opinia block: done 6190cab
- T4 - Delete own review after confirming in a dialog: done 690bd5e
- T5 - Show average rating and count on the product page: done 8968b6d
- T6 - Show average rating and count on the product list card: done 0bc2f5e

## Notes

### T2

- decision | name of the new error code for R14.2 (the task leaves it open) | REVIEW_NOT_FOUND, with factory AppErrors.reviewNotFound
- decision | English text of REVIEW_NOT_FOUND (the task gives only the Polish one) | "You have no review of this product"

### T3

- decision | how the service tells "no own review" (R14.2) | `updateOwnReview` in the repository runs one `updateMany` on userId+productId and returns whether a row changed; false throws REVIEW_NOT_FOUND (no separate findOwnReview, so a review deleted in between is covered too)
- decision | where the edit form lives | `ReviewForm` gets an optional `review` prop: with it, the form is in edit mode (no own card or heading, "Zapisz zmiany"/"Anuluj", `updateReviewAction`); `OwnReview` became a client component holding the editing state
- decision | extra i18n key beyond DoD.10 | `reviews.form.saving` ("Zapisywanie…"/"Saving…") for the submit button's busy label
- decision | `updateReviewSchema` | an alias of `createReviewSchema` (same fields and slug), so edit validation is identical to a new review

### T4

- decision | how the service tells "no own review" on delete (R14.2) | `deleteOwnReview` in the repository runs one `deleteMany` on userId+productId and returns whether a row was removed; false throws REVIEW_NOT_FOUND (same shape as `updateOwnReview`)
- decision | where the delete confirm and errors live | in `OwnReview` itself (AlertDialogTrigger on the "Usuń" button, so focus returns to it on cancel or error); a rejected delete shows a `role="alert"` line above the buttons; success needs no client step because the action revalidates the product page and the server swaps the block for the form
- decision | i18n keys | `reviews.own.delete` and `reviews.own.deleteConfirm.{title,description,cancel,confirm}` in PL and EN; confirm button is "Usuń opinię" so it does not collide with the "Usuń" trigger by accessible name

### T5

- decision | shape of the average and count in the service data | `ReviewsSectionData.rating: ProductRating | null` (`{ average, count }`, average unrounded); `findRatingsByProducts(productIds)` in the repository returns a `Map` from one `groupBy`, so the list card (R9.3) can reuse it with many ids
- decision | plural forms | one ICU leaf `reviews.summary.count` per language (`{count, plural, one/few/many/other}` in pl, `one/other` in en); the average is formatted with `useFormatter` (1 fraction digit), so "4,3" / "4.3" follow the shop locale
- decision | accessibility of the summary | stars and the visible average are `aria-hidden`; a `sr-only` "Ocena: 4,3 z 5" (existing `item.rating` key) plus the count form the link's accessible name
- malformed | Critical | app/products/[slug]/page.tsx:84 | R10 | For a product without reviews `RatingSummary` returns null, but its wrapper `<div>` is still rendered as a flex item of `<div className="mt-6 flex flex-col gap-2">`, so the empty item adds a second `gap-2` and the stock line moves 8px further below the price. Products without reviews still get something from the summary, and the price block of the product page changes (Must not change):
   <div className="mt-6 flex flex-col gap-2">
     <p ...>{formatMoney(startingVariant.price, locale)}</p>
     <div>
       <RatingSummary rating={reviews.rating} href={`#${REVIEWS_SECTION_ID}`} />
     </div>
| Render the wrapper only when `reviews.rating` is set (`{reviews.rating && <div>...</div>}`), or drop the wrapper and let `RatingSummary` be the flex item itself, so a product without reviews keeps the price block it had before
- review | returned FAIL with no finding a coder can act on

### T6

- decision | shape of the rating on the list item | `ProductListItem.rating: ProductRating | null` (reuses `findRatingsByProducts` of the reviews repository, same unrounded average and Map as T5); the wishlist's `toListItemIfListed` passes `null` because it never shows a rating
- decision | where the price sort fetches ratings | after the in-memory sort and slice, only for the products of the requested page, so the grouping query never covers all matching products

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
