Invoke the viber:spec-implementor skill to implement this plan.

# Product reviews - hiding and restoring reviews in the admin panel

Spec: docs/\_specs/2026-12-21-13-00-16_reviews-admin-moderation/spec.md
Plan: C:/Users/Dell/.claude/plans/modular-doodling-blanket-of-e248428e-b2b5-4e8a-90fa-e0d1f7c088ab.md
Issue: #79

## Order

- Wave 1: T1, T9
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5
- Wave 6: T6
- Wave 7: T7
- Wave 8: T8

## Tasks

### T1 - Add the hiddenAt column to Review

Delivers: The database stores for each review whether and since when it is hidden.
Covers: D3
Files: prisma/schema.prisma, ARCHITECTURE.md
Blocked-by: none
TDD: none (shape)
Tests: none
Seam: none
Model: haiku
DoD:

- `model Review` in `prisma/schema.prisma` has the nullable `hiddenAt` column of the spec's Contracts, mapped to `hidden_at` as `Timestamptz(6)`, with an index serving the admin list newest first and the visible-only shop queries.
- A migration adding the column and the index is generated in a new timestamped folder under `prisma/migrations/` and applied to the locally configured database (Constraints); the coder reports its path in `FILES:`.
- The Review model in the ER diagram (around line 677) and in the Prisma model listing (around line 958) of `ARCHITECTURE.md` shows `hiddenAt`.
  Verify: npx prisma migrate status => "Database schema is up to date!"

### T2 - Leave hidden reviews out of the shop list and ratings

Delivers: A hidden review no longer shows in the product page list, nor counts in the average and count on the product page and the product list card, and shows and counts again once it is visible.
Covers: R12
Files: features/reviews/repositories/review.repository.ts, +tests/integration/review-moderation.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: getReviewsSectionData, findRatingsByProducts | tests/integration/review-moderation.integration.test.ts
Model: sonnet
DoD:

- R12.1: `getReviewsSectionData` lists and pages only reviews whose `hiddenAt` is null; setting `hiddenAt` back to null brings the review back into the list.
- R12.2: the `rating` and `total` of `getReviewsSectionData` leave a hidden review out, and include it again once it is visible.
- R12.3: `findRatingsByProducts` for several products leaves hidden reviews out of the average and count, and a product whose reviews are all hidden has no entry.
  Verify: npx vitest run --project=integration tests/integration/review-moderation.integration.test.ts => all tests pass

### T3 - Show the author their hidden review marked as moderated

Delivers: The author of a hidden review sees it in the "Twoja opinia" block with the moderation mark and only the "Edytuj" button, cannot write a second review, and keeps it hidden when editing it.
Covers: R13, R14, R15, R16, D2, D4, D9
Files: features/reviews/repositories/review.repository.ts, features/reviews/services/review.service.ts, features/reviews/services/review.service.test.ts, features/reviews/components/own-review.tsx, features/reviews/components/own-review.test.tsx, i18n/pl/reviews/reviews.json, i18n/en/reviews/reviews.json, tests/integration/review-moderation.integration.test.ts
Blocked-by: T1, T2
TDD: required
Tests: integration
Seam: OwnReview, getReviewsSectionData, createReview, updateReview | features/reviews/components/own-review.test.tsx, features/reviews/services/review.service.test.ts, tests/integration/review-moderation.integration.test.ts, i18n/keys.test.ts
UI: states, accessibility
Model: sonnet
DoD:

- The `has-review` viewer state of `getReviewsSectionData` carries the own review's `hiddenAt`, also when the review is hidden.
- `OwnReview` of a hidden review shows the mark `own.hidden` under the title: R13.1 in Polish, R13.2 in English, with the same key in both files.
- `OwnReview` of a hidden review shows "Edytuj" and no "Usuń" button (R16); a visible review still shows both.
- `createReview` by an author whose review of the product is hidden throws the existing "review already exists" error and stores nothing (R14).
- `updateReview` of a hidden review saves the new rating and text and leaves `hiddenAt` unchanged (R15).
  Verify: npx vitest run features/reviews/components/own-review.test.tsx features/reviews/services/review.service.test.ts tests/integration/review-moderation.integration.test.ts i18n/keys.test.ts => all tests pass

### T4 - Refuse the author's delete of a hidden review

Delivers: Deleting one's own hidden review is rejected by the server with an error naming the moderation as the reason, and the review stays.
Covers: R17, D4, D10
Files: lib/errors/app-error.ts, i18n/pl/common/errors.json, i18n/en/common/errors.json, features/reviews/repositories/review.repository.ts, features/reviews/services/review.service.ts, features/reviews/services/review.service.test.ts, tests/integration/review-moderation.integration.test.ts
Blocked-by: T1, T2
TDD: required
Tests: integration
Seam: deleteReview | features/reviews/services/review.service.test.ts, tests/integration/review-moderation.integration.test.ts, i18n/keys.test.ts
Model: sonnet
DoD:

- `deleteReview` of the viewer's own hidden review throws a new `AppErrors` error with its own code, and the review stays in the database.
- The new error's message is R17.1 in `i18n/pl/common/errors.json` and R17.2 in `i18n/en/common/errors.json`, under the same key.
- `deleteReview` of the viewer's own visible review still deletes it, and of a missing review still throws the existing "review not found" error.
  Verify: npx vitest run features/reviews/services/review.service.test.ts tests/integration/review-moderation.integration.test.ts i18n/keys.test.ts => all tests pass

### T5 - Add the Recenzje admin section with the reviews table

Delivers: An admin opens "Recenzje" from the admin nav and sees all reviews newest first, 20 per page, with product, rating, text, author email, date and visibility status.
Covers: R1, R2, R4, R5, R6, D8
Files: lib/routes.ts, features/admin/components/admin-nav.tsx, features/admin/components/admin-nav.test.tsx, tests/integration/admin-panel-access.integration.test.ts, i18n/pl/admin/admin.json, features/reviews/constants.ts, +features/reviews/admin-review-filters.ts, features/reviews/repositories/review.repository.ts, features/reviews/services/review.service.ts, features/reviews/services/review.service.test.ts, +app/admin/reviews/(list)/page.tsx, +app/admin/reviews/(list)/loading.tsx, +features/admin/components/admin-reviews-table.tsx, +features/admin/components/admin-review-status-cell.tsx, +features/admin/components/admin-review-status-cell.test.tsx, tests/integration/review-moderation.integration.test.ts, ARCHITECTURE.md
Blocked-by: T1, T2
TDD: required
Tests: integration
Seam: AdminNav, listReviewsForAdmin, AdminReviewStatusCell | features/admin/components/admin-nav.test.tsx, features/reviews/services/review.service.test.ts, features/admin/components/admin-review-status-cell.test.tsx, tests/integration/review-moderation.integration.test.ts, tests/integration/admin-panel-access.integration.test.ts
UI: app-shell, data-display, states
Model: sonnet
DoD:

- R1: the admin nav lists "Recenzje" linking to `/admin/reviews` after Dashboard, Products and Orders, marked `aria-current` on that route.
- R2: `listReviewsForAdmin` returns the reviews of all products, hidden ones included, newest first, 20 per page, with the page and the page count.
- R6: `listReviewsForAdmin` for a page beyond the last returns the last page, and `/admin/reviews` with such a page redirects to the last page's URL.
- R4: the admin page query returns per review the product name and slug, rating, text, author email, creation date and `hiddenAt`, and `/admin/reviews` renders them as a semantic server-rendered table whose product cell links to the product's shop page.
- R5.1: the status cell of a visible review shows "Widoczna".
- R5.2: the status cell of a hidden review shows "Ukryta" with "od DD.MM.RRRR, GG:MM" of its `hiddenAt` under it, in the Polish format.
- `/admin/reviews` shows a loading skeleton for the list while it loads (no test).
- `ARCHITECTURE.md` near line 362 lists `/admin/reviews` among the admin lists.
  Verify: npx vitest run features/admin/components/admin-nav.test.tsx features/reviews/services/review.service.test.ts features/admin/components/admin-review-status-cell.test.tsx tests/integration/review-moderation.integration.test.ts tests/integration/admin-panel-access.integration.test.ts => all tests pass

### T6 - Filter the admin reviews table by visibility

Delivers: An admin narrows the reviews table to All, Visible or Hidden reviews, the choice kept in the URL.
Covers: R3
Files: features/reviews/admin-review-filters.ts, +features/admin/components/admin-reviews-filters.tsx, app/admin/reviews/(list)/page.tsx, features/reviews/repositories/review.repository.ts, features/reviews/services/review.service.ts, features/reviews/services/review.service.test.ts, i18n/pl/admin/admin.json, tests/integration/review-moderation.integration.test.ts
Blocked-by: T5
TDD: required
Tests: integration
Seam: listReviewsForAdmin | features/reviews/services/review.service.test.ts, tests/integration/review-moderation.integration.test.ts
UI: data-display, accessibility
Model: sonnet
DoD:

- `listReviewsForAdmin` with the Visible filter returns only reviews whose `hiddenAt` is null, with Hidden only the others, and with All or an unknown value all reviews; page count and the last-page clamp follow the filtered count.
- `/admin/reviews` shows the All / Visible / Hidden filter with the current choice marked; choosing one updates the URL and goes back to page 1, and the pagination links keep the filter.
  Verify: npx vitest run features/reviews/services/review.service.test.ts tests/integration/review-moderation.integration.test.ts => all tests pass

### T7 - Clamp review text in the admin table with in-place expand

Delivers: In the admin reviews table a long review text shows 3 lines and a "Pokaż całość" button that shows the whole text in place.
Covers: R7, D5
Files: +features/admin/components/admin-review-text.tsx, +features/admin/components/admin-review-text.test.tsx, features/admin/components/admin-reviews-table.tsx, i18n/pl/admin/admin.json
Blocked-by: T5
TDD: required
Tests: unit
Seam: AdminReviewText | features/admin/components/admin-review-text.test.tsx
UI: data-display, accessibility
Model: sonnet
DoD:

- `AdminReviewText` renders the text clamped to 3 lines with a "Pokaż całość" button; clicking it shows the full text in place and removes the clamp.
- The text column of the admin reviews table renders through `AdminReviewText`.
  Verify: npx vitest run features/admin/components/admin-review-text.test.tsx => all tests pass

### T8 - Hide and restore a review from the admin table

Delivers: An admin hides a visible review with "Ukryj" and restores a hidden one with "Przywróć" in its row, without a confirmation, and sees the row and the list update at once.
Covers: R8, R9, R10, R11, R12, D1, D3, D6
Files: +features/admin/actions/set-review-visibility.action.ts, features/admin/components/admin-review-status-cell.tsx, features/admin/components/admin-review-status-cell.test.tsx, features/admin/components/admin-reviews-table.tsx, features/reviews/repositories/review.repository.ts, features/reviews/services/review.service.ts, features/reviews/services/review.service.test.ts, i18n/pl/admin/admin.json, features/admin/CLAUDE.md, tests/integration/review-moderation.integration.test.ts
Blocked-by: T5
TDD: required
Tests: integration
Seam: setReviewVisibilityAction, AdminReviewStatusCell | features/reviews/services/review.service.test.ts, features/admin/components/admin-review-status-cell.test.tsx, tests/integration/review-moderation.integration.test.ts
UI: data-display, states, accessibility
Model: sonnet
DoD:

- R8.1: the action called by an admin to hide a visible review sets its `hiddenAt` to the current time (D3).
- R8.2: the action called by an admin to restore a hidden review sets its `hiddenAt` back to null (D3, D1).
- R11.1: the action called by a logged-in non-admin returns FORBIDDEN and changes nothing.
- R11.2: the action called by a guest returns UNAUTHORIZED and changes nothing.
- After a successful hide or restore the action revalidates `/admin/reviews` and the shop product page and product list, so R12 shows there.
- The status cell of a visible review shows "Ukryj", of a hidden review "Przywróć"; a click calls the action at once, with no confirmation dialog (R8, D6).
- R9: after a click the cell shows the other status and the other button right away, and refreshes the route once the action resolves.
- R10: a failed hide or restore shows the action's error message as a toast.
- `features/admin/CLAUDE.md` lists the new action under the admin actions with its ADMIN rule (no test).
  Verify: npx vitest run features/reviews/services/review.service.test.ts features/admin/components/admin-review-status-cell.test.tsx tests/integration/review-moderation.integration.test.ts => all tests pass

### T9 - Drop the empty rating wrapper on the product page

Delivers: On the page of a product without reviews the stock line stays in place, with no empty wrapper above it.
Covers: R18
Files: app/products/[slug]/page.tsx
Blocked-by: none
TDD: none (shape)
Tests: none
Seam: none
UI: layout-spacing
Model: sonnet
DoD:

- `app/products/[slug]/page.tsx` renders the `<div>` around `RatingSummary` only when `reviews.rating` exists.
  Verify: npx tsc --noEmit => exits 0 with no errors
