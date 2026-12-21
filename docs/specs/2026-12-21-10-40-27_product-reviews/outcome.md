# Outcome: #79 Product reviews P1: writing and listing reviews on the product page

Issue: #79

## Summary

Delivered: a product page has an "Opinie" section below the grid (R6) that shows the viewer their state: a form for an eligible user, a login link for a guest, a not-eligible notice for others (R7.1-R7.3). An eligible user can write a review with a 1-5 rating and a text of 10-2000 characters, with readable validation messages (R2-R5). The author then sees a "Twoja opinia" block instead of the form, and their review is not repeated in the list (R8). The server rejects a guest, a non-eligible user, a second review and an inactive or missing product (R9, R10). The list shows visible reviews newest first, 10 per page, paged by the `reviewsPage` link, with "Brak opinii" when empty (R11, R12). Each item shows stars, date, text and "Zweryfikowany zakup", with no author data (R13). All reviews show whatever the language (R14). Texts exist in Polish and English (R15). Reviews cascade-delete with their author or product (R16). A deactivated product keeps its reviews and its page returns 404 (R17). R1 eligibility is delivered through own DELIVERED orders only. Tests: PASS (4/4 tasks done).
Not delivered: none
Spec drift: none
Next: the Playwright scenario tests/e2e/reviews.spec.ts was not run (type-checked and linted only), so run it in CI. Findings left standing: T2 Critical (malformed) in tests/integration/review-list.integration.test.ts:131: the integration test asserts page clamping and fallback logic that belongs in a unit test of `getReviewsSectionData`. T2 review returned FAIL with no finding a coder can act on. T2 Minor: duplicated comment and `vi.mock` at app/products/[slug]/page.test.tsx:46-49. T1 Minor: the index `@@index([productId, createdAt])` is needed by no T1 DoD clause. T4 left `lib/errors/app-error.ts` and `i18n/*/common/errors.json` unformatted by prettier because they are CRLF. P2 (edit, delete, average) and P3 (moderation) are left for later runs.

## Tasks

- T1 - Add the Review model with cascades and CHECK constraints: done 3088e8c
- T2 - Show the reviews section with a paged list on the product page: done 67f9f4f
- T3 - Show each viewer their reviews-section state: done 84a57fc
- T4 - Write a review from the product page: done f937640

## Notes

### T1

- decision | Review index: the task names only the unique userId+productId | added @@index([productId, createdAt]) (migration review_product_id_created_at_idx): the product-delete cascade and the paged product list both filter by productId; Postgres does not index foreign keys itself.
- decision | Text CHECK: R4 counts length after trimming, R14 stores text as written | CHECK is char_length(btrim("text")) BETWEEN 10 AND 2000; the stored value is not trimmed by the schema.
- decision | DoD.5 "getBySlug calls notFound()" | asserted as the thrown error's digest containing NEXT_HTTP_ERROR_FALLBACK;404 (same as the other integration tests).
- Minor | prisma/schema.prisma:146 | Leftover: `@@index([productId, createdAt])` (and `review_product_id_created_at_idx` in the migration) is needed by no DoD clause of T1. It serves later paging (D5), per notes DECISION 1
- review | Critical by kind | Test 1

### T2

- decision | DoD.7 names ARCHITECTURE.md line 3167 for the roadmap entry | the entry "Reviews/ratings" is now at line 3194 (T1 added lines above); marked "Reviews/ratings: w toku (issue #79)".
- decision | page beyond the last reviews page (R11 is silent) | getReviewsSectionData clamps to the last page (and a bad value to page 1) instead of redirecting, so the product page never shows "Brak opinii" for a product that has reviews.
- decision | where the page number is read | the page reads `reviewsPage` from searchParams and passes the raw string as getReviewsSectionData(productId, rawPage); pagination links are `/products/<slug>?reviewsPage=<n>#reviews`.
- decision | R15 mentions form and error texts | reviews.json holds only the keys this task renders (section.title, section.empty, item.rating, item.verified); form and error keys come with their own tasks.
- Minor | app/products/[slug]/page.test.tsx:48 | Leftover: the comment and `vi.mock("@/features/reviews/services/review.service", ...)` of lines 46-47 are repeated verbatim at lines 48-49.
- malformed | Critical | tests/integration/review-list.integration.test.ts:131 | Test | The integration test asserts decisions in the logic of `getReviewsSectionData` (the `pageSchema` fallback `.catch(1)`, the clamp `Math.min(..., pageCount)` and `Math.max(1, ...)`), which no unit test proves; integration tests never assert a decision in the logic (integration-tests.md):
  const invalid = await getReviewsSectionData(productId, "abc")
  const beyond = await getReviewsSectionData(productId, "99")
  expect(invalid.page).toBe(1) ... expect(beyond.page).toBe(2)
  expect(await getReviewsSectionData(empty.id)).toEqual({ items: [], total: 0, page: 1, pageCount: 1 })
  | Move the invalid page, beyond-last page and zero-reviews page/pageCount cases into a unit test of `getReviewsSectionData` with `countByProduct`/`findByProduct` mocked (parameterised there, asserting page, pageCount and the skip/take passed), and keep in the integration test only what the database shows: order newest first, the 10/3 page slices, the other product's review excluded, text as stored and the selected fields.
- review | returned FAIL with no finding a coder can act on

### T3

- decision | how the service learns the viewer | getReviewsSectionData(productId, rawPage, viewer) takes `{ id, role } | null` (services here never call auth()); page.tsx reads the session once and passes it, so page.tsx and page.test.tsx (outside Files) changed minimally.
- decision | state when the user has a review | has-review wins over the eligibility query (the query is not even run), so an author stays an author whatever their orders are.
- decision | pagination with an own review | countByProduct and findByProduct both exclude the viewer's own review, so the page count matches the list; "Brak opinii" is hidden when the only review is the viewer's own block.
- decision | eligible state UI | renders nothing in this task (the form comes with its own task, R7.1).
- decision | ReviewsSectionData shape | gained required `viewer` ({status: guest | not-eligible | eligible | has-review}); callers and mocks (page.test.tsx) were updated.
- review | Critical by kind | DoD 1

### T4

- decision | how the form names the product: ReviewsSection gets only `slug` and `data` from page.tsx, and adding productId to ReviewsSectionData or the viewer state breaks the toEqual assertions of review-list.integration.test.ts (outside Files) | the action takes `productSlug`; the service resolves it to an active product's id (R9.3: inactive or missing slug -> REVIEW_PRODUCT_UNAVAILABLE) and the action revalidates `/products/<slug>`. page.tsx is unchanged.
- decision | order of the server checks | session (UNAUTHORIZED) -> schema (validation) -> active product -> own review exists (REVIEW_ALREADY_EXISTS) -> eligibility (REVIEW_NOT_ELIGIBLE) -> insert; P2002 on insert -> REVIEW_ALREADY_EXISTS.
- decision | how text length is counted (R4 says characters) | code points (Array.from) via superRefine, like the DB CHECK char_length; `.min()/.max()` would count UTF-16 units and let 5-9 emoji pass Zod and fail the CHECK as a server error. The issues keep codes too_small/too_big with minimum/maximum, so the global Zod error map and resolveErrorMessage handle them as usual.
- decision | where readable server rejections appear | an inline role="alert" line with an icon above the submit button (not a toast), input kept; field errors from the server go to their fields.
- decision | refresh after a successful save | relies on revalidatePath in the action (Next re-renders the current product page in the action response); no router.refresh() in the form.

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
