# Outcome: Product reviews - hiding and restoring reviews in the admin panel

Issue: #79

## Summary

Delivered: all 9 tasks done, tests PASS. An admin has a "Recenzje" section in the nav (R1) with a server-rendered table, newest first, 20 per page, filtered All / Visible / Hidden, a page beyond the last redirecting to the last, and the columns product link, rating, text, author email, date and status (R2-R6). The text is clamped to 3 lines with "Pokaż całość" (R7). "Ukryj" and "Przywróć" work without confirmation, update the row at once, refresh the list and show failures as a toast (R8-R10). Both are refused for non-admins and guests (R11). Hidden reviews drop out of the product page list and of the average and count on the product page and list card (R12). The author sees their hidden review marked as moderated, cannot write a second one, can edit it and keep it hidden, has no "Usuń", and the server refuses the delete with the moderation message (R13-R17). The product page no longer renders an empty rating wrapper (R18). The `hiddenAt` column and its migration are applied to the shared database.
Not delivered: none
Spec drift: none
Next: nothing blocking. Two minor findings from the final review stand: the stale comment in features/reviews/services/review.service.ts:77 (it says "wszystkie opinie produktu", but only visible ones are returned now), and app/admin/CLAUDE.md:3 (its list of route groups holding `loading.tsx` omits the new `reviews/(list)/`). T5, T6 and T7 each logged a review FAIL with no finding a coder could act on, and the final tests pass.

## Tasks

- T1 - Add the hiddenAt column to Review: done fedde3f
- T2 - Leave hidden reviews out of the shop list and ratings: done b7f92e7
- T3 - Show the author their hidden review marked as moderated: done cf7fb8c
- T4 - Refuse the author's delete of a hidden review: done d398d41
- T5 - Add the Recenzje admin section with the reviews table: done be7c1e3
- T6 - Filter the admin reviews table by visibility: done 5b32032
- T7 - Clamp review text in the admin table with in-place expand: done 92a88b8
- T8 - Hide and restore a review from the admin table: done 4aa3655
- T9 - Drop the empty rating wrapper on the product page: done 29b21bc

## Notes

### T1

- decision | index serving the admin list newest first and the visible-only shop queries was not named | one index @@index([hiddenAt, createdAt(sort: Desc)]) = review_hidden_at_created_at_idx; the existing [productId, createdAt] index keeps serving the per-product shop queries
- decision | migration folder name not given | prisma migrate dev --name add_review_hidden_at, folder prisma/migrations/20261221121907_add_review_hidden_at (applied to the configured neondb, shared with production, as the Constraints allow)

### T3

- decision | where the hidden mark sits | under the title as muted text with an EyeOff icon; no separate tests for update leaving hiddenAt (covered by integration)
- review | Critical by kind | Test 2

### T4

- decision | how the service tells a hidden review from a missing one | deleteOwnReview deletes only hiddenAt: null rows (atomic); on false the service reads findOwnReview and throws REVIEW_HIDDEN_BY_MODERATION when hiddenAt is set, else REVIEW_NOT_FOUND

### T5

- decision | how the page learns the requested page was beyond the last | listReviewsForAdmin clamps (DoD.3) and returns the actual page; page.tsx redirects when filters.page > returned page, to buildAdminReviewsQuery({ page })
- decision | empty list not specified | page shows a plain muted "Brak recenzji" line (key admin.reviews.empty) instead of an empty table
- decision | text column | rendered in full (pre-line, wrapped); the clamp with expansion is D5/R7, not this task
- malformed | Critical | tests/integration/review-moderation.integration.test.ts:293 | Test | The page-markup assertions on the status column repeat a case the unit test of the diff already proves (`admin-review-status-cell.test.tsx` asserts "Widoczna", "Ukryta" and "od 05.03.2026, 23:30"), and two of them prove nothing: the review texts seeded by this test, "Widoczna opinia z przyszłości." and "Ukryta opinia z przyszłości.", already contain those words, so the assertions pass even without a status cell. The `hiddenAt` mapping from the database is already asserted on `items` at line 289 (`hiddenAt: new Date("2099-03-05T22:30:00Z")`).
  expect(markup).toContain("Widoczna")
  expect(markup).toContain("Ukryta")
  expect(markup).toContain("od 05.03.2099, 23:30")
  | Drop these three assertions from the integration test. The status cell's labels and date format stay proven by admin-review-status-cell.test.tsx.
- malformed | Critical | tests/integration/review-moderation.integration.test.ts:305 | Test | The integration test asserts a decision in the logic that no DoD clause asks for: an invalid page "abc" falls back to page 1, which is `pageSchema = z.coerce.number().int().min(1).catch(1)` in features/reviews/admin-review-filters.ts. A test that runs against the real database must not assert that decision.
  expect(await render("abc")).toContain("<table")
  | Remove this assertion. If the fallback should be proven, add a unit test of `parseAdminReviewFilters` instead.
- review | returned FAIL with no finding a coder can act on

### T6

- decision | filter UI | server-rendered links in a SegmentedControl (aria-current on the chosen one), param `visibility`, omitted from the URL for All; links carry no page so a choice returns to page 1, and page/redirect links keep it
- Minor | features/reviews/services/review.service.test.ts:336 | Leftover test that proves no DoD clause: "nieznany wybór zwraca wszystkie opinie" checks only the mock's own fallback (`matches` returns `true` for any other value). The service has no branch for it, and the test already passed in the red log (`✓ nieznany wybór zwraca wszystkie opinie`).
- malformed | Critical | tests/integration/review-moderation.integration.test.ts:327 | Test | The integration test asserts the URL-building decision and what the UI renders, not what the database reveals:
  expect(markup).toMatch(/href="\/admin\/reviews\?visibility=hidden"[^>]\*aria-current="page"|.../)
  expect(markup).toContain('href="/admin/reviews"')
  expect(markup).toContain('href="/admin/reviews?visibility=visible"')
  These are the branches of buildAdminReviewsQuery ("all" left out of the URL, `visibility` set otherwise) and the SegmentedControl's `aria-current`. testing-strategy.md says integration "proves only that the code works with the real dependency, never a behaviour", and Earned says never to test "what a user interface renders" | Prove the href decisions in the unit test of buildAdminReviewsQuery (finding above) and drop lines 327-330 from the integration test. Keep the database-backed assertions: filtered items, totals, and the hidden-only rows in the markup.
- review | Critical by kind | DoD 1
- decision | unit test of admin-review-filters.ts asked by fix T6-1 lies outside Files | added features/reviews/admin-review-filters.test.ts beside the other admin-\*-filters tests, and ran it with Verify

### T7

- decision | whether the "Pokaż całość" button shows only for overflowing text | always shown (DoD.1 and R7 say every text is clamped with the button; jsdom cannot measure overflow); it disappears after expanding, no collapse
- decision | where the key lives | admin.reviews.showMore in i18n/pl/admin/admin.json; the component is a client component using useTranslations (Polish provider from app/admin/layout.tsx)
- malformed | Critical | features/admin/components/admin-reviews-table.tsx:61 | DoD.2 | TDD: required and DoD.2 does not end in "(no test)", but no test of the diff fails without the wiring of the text column. The only test file of the diff, features/admin/components/admin-review-text.test.tsx, renders `<AdminReviewText text={LONG_TEXT} />` on its own. Reverting the cell to the old
  <td className={`${TEXT_CELL} max-w-md whitespace-pre-line break-words`}>
    {review.text}
  leaves every test green, and no test anywhere renders `AdminReviewsTable` (grep finds it only in admin-reviews-table.tsx and app/admin/reviews/(list)/page.tsx) | Add a composite test of AdminReviewsTable (for example features/admin/components/admin-reviews-table.test.tsx) that renders one review and asserts that its text cell holds the "Pokaż całość" button and the text with the line-clamp-3 class, so the test fails when the cell renders `review.text` directly.
- review | returned FAIL with no finding a coder can act on

### T8

- decision | what an unknown review id does | `setReviewHiddenAt` uses `prisma.review.update`: P2025 becomes the generic `server` error toast with a traceId (no new error code: errors.json is outside Files and REVIEW_NOT_FOUND's text is about the author's own review)
- decision | what a failed click does to the row | the optimistic status is reverted to the previous one, the error goes to a toast, the route is refreshed after every result; the button is disabled while the action runs
- decision | where the action's auth/revalidation is proven | the integration test (review-moderation) with `@/lib/auth/auth` and `next/cache` mocked; it also mocks `useRouter` of `next/navigation` because the page render now includes the client status cell

### T9

- decision | tsc --noEmit failed on tests/integration/products-repository.integration.test.ts (T6's, rating: [5,4,4][i] possibly undefined) | changed it to '?? 5' (values are always defined) so Verify exits 0

### Close

- final review | Minor | features/reviews/services/review.service.ts:77 | Stale comment: "Dane sekcji „Opinie” strony produktu (...): wszystkie opinie produktu od najnowszej" — since R12.1 `findByProduct`/`countByProduct` return only reviews with `hiddenAt: null`, not all reviews.
- final review | Minor | app/admin/CLAUDE.md:3 | Stale rule: "Keep `loading.tsx` only inside the route groups `(dashboard)/`, `orders/(list)/` and `products/(list)/`" — the build added `app/admin/reviews/(list)/loading.tsx`, which the list does not name.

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

### P3 - Moderation in the admin panel (built)

- New admin section "Recenzje" added to the admin nav next to Dashboard, Products and Orders (`features/admin/components/admin-nav.tsx`) (decision 8.1).
- A table, newest first, 20 per page, with a filter All / Visible / Hidden; columns: product with a link to its shop page, rating, text, author email (visible only to the admin), date and status (decision 8.1). Admin lists are semantic server-rendered tables without TanStack Table (ARCHITECTURE.md line 362; example `app/admin/orders/(list)/page.tsx`).
- Buttons "Ukryj" and "Przywróć"; hiding can be undone (decision 8.1). Rejected: irreversible hiding (8.2), a hide button directly on the PDP for an admin (8.3).
- A hidden review disappears from the PDP list and from the average and count on the PDP and the PLP (issue #79 acceptance criterion).
- The author sees their hidden review in the "Twoja opinia" block marked "Ukryta przez moderację, niewidoczna dla innych" and cannot write a second one (decision 11.1). Rejected: the author does not see a hidden review and may write a new one (11.2).
- Admin actions start with `requireRole(["ADMIN"])` inside `toActionResult`; panel texts use `createLocaleTranslator("pl")` (`features/admin/CLAUDE.md`).
