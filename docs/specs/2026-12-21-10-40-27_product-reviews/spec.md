# #79 Product reviews and ratings - P1 Writing and listing reviews

Customers who received a product write a review on its page; everyone reads the reviews there.

## Goal

Shop customers cannot see the opinions of other buyers, and those opinions are one of the main factors in a purchase decision (GitHub issue #79, roadmap phase 3 "Reviews/ratings"). This phase lets buyers who received a product review it and shows those reviews on the product page.

## Requirements

- R1: A logged-in user with role CUSTOMER or ADMIN is eligible to review a product when at least one of their own orders (placed while logged in to that account) has status DELIVERED and contains any variant of that product; orders placed as a guest do not count. Once eligible for a product, a user stays eligible.
- R2: A user has at most one review per product.
- R3: A review has a required rating that is an integer from 1 to 5.
- R4: A review has a required text that, after trimming spaces from both ends, has from 10 to 2000 characters; a review has no title.
- R5: Invalid input to the review form (R3, R4) is rejected with readable messages.
- R6: The product page shows a new section "Opinie" (en: "Reviews") below the existing two-column grid.
- R7: The "Opinie" section shows each viewer what they can do:
  - R7.1: an eligible user (R1) without a review: a form with a rating picker (1-5) and a text field;
  - R7.2: a guest: information on who can add a review, with a link to log in that returns to this product page;
  - R7.3: a logged-in user who is not eligible: information that a review can be added by a customer who received this product.
- R8: After writing a review, the author sees at the top of the section a block "Twoja opinia" (en: "Your review") with their review instead of the form; their own review does not appear a second time in the list of other reviews. The block has no edit or delete buttons.
- R9: The server rejects writing a review, with a readable error, in each of these cases:
  - R9.1: the user is not eligible (R1);
  - R9.2: the user already has a review of this product (R2);
  - R9.3: the product is inactive or does not exist.
- R10: The server rejects writing a review by a guest (no session) as unauthorized.
- R11: The section lists visible reviews, newest first, 10 per page; pages are switched by links with a `reviewsPage` parameter in the URL, like the product list pagination.
- R12: With no reviews, the section shows "Brak opinii" (en: "No reviews yet").
- R13: Each listed review shows its rating as stars, the date it was written, its text and the label "Zweryfikowany zakup" (en: "Verified purchase"), and no author data at all.
- R14: The product page shows all visible reviews regardless of the shop language and of the language they were written in; review text is stored and shown as written.
- R15: All shop texts of the section, the form and the errors exist in Polish and English.
- R16: A review is deleted by cascade together with what it belongs to:
  - R16.1: a review is deleted when its author's account is deleted;
  - R16.2: a review is deleted when its product is deleted.
- R17: The shop does not show reviews of a deactivated product:
  - R17.1: reviews of a deactivated product stay stored;
  - R17.2: the product page of a deactivated product returns 404, so its reviews are not shown;
  - R17.3: the product list does not list a deactivated product.

## Out of scope

- Photos in reviews, shop replies, "helpful" votes and moderation before publishing.
- Sorting or filtering the product list by rating (a "Best rated" sort was rejected).
- Reviews based on guest orders.
- Demo data: the seed stays unchanged; tests create their own data.
- Editing, deleting, average and count, and admin moderation: later phases (see Phases).

## Must not change

- The existing product page content and behaviour: gallery, price, add to cart, wishlist heart.
- The product list.
- Order placement and order status changes.

## Decisions

- D1: Only the user's own orders count for eligibility (R1). Rejected: also counting guest orders placed with the same email as the account, because accounts do not verify their email, so anyone could register on someone else's address and review their purchases.
- D2: The text is required and a review has no title (R4). Rejected: optional text; a required title of 3-100 characters.
- D3: A review shows no author data (R13). Rejected: a masked email like "k\*\*\*@gmail.com"; a new optional display name.
- D4: Reviews are written only on the product page (R6). Rejected: also or only a "Rate product" link on delivered order details.
- D5: Reviews are paged by URL links, 10 per page (R11). Rejected: "Show more" loading 5 more without reload; all reviews at once.
- D6: All reviews are shown regardless of language (R14). Rejected: storing the review language and showing only reviews in the current language.
- D7: Reviews are deleted by cascade with the author's account or the product (R16). Rejected: keeping reviews with the author set to null on account deletion.
- D8: The seed stays unchanged. Rejected: seeding 3 customer accounts and 6 demo reviews.
- D9: After writing, the author sees their review in a "Twoja opinia" block instead of the form, not repeated in the list (R8).

## Constraints

- The app has no way today to delete an account or a product; the cascade of R16 matches the one the wishlist uses on both of its links.

## Tests

The highest seams are the product page, through Playwright end-to-end tests that create their own account and clean up, and the review action, through integration tests on the real database that call it directly with a mocked session; component tests sit next to the components.

## Code

- ARCHITECTURE.md:3167 | roadmap phase 3 lists "- Reviews/ratings" | R6
- features/orders/services/order.service.ts:148 | `Order.userId` is nullable and set only when the order is placed (`ctx.kind === "user" ? ctx.userId : null`) | R1
- features/auth/services/register.service.ts | registration only creates the user; nothing links a guest order to an account later (login only merges the guest cart) | R1
- prisma/schema.prisma:248-263 | `OrderItem` links only to a variant (`variantId` -> `ProductVariant`), no productId; the product is reached through `ProductVariant.productId` | R1
- features/orders/transitions.ts:3-16 | DELIVERED is terminal: `SHIPPED: ["DELIVERED"]`, `DELIVERED: []`, `CANCELLED: []` | R1
- prisma/schema.prisma:35-54 | `User` has no name field, only email | R13
- prisma/schema.prisma:311-325 | `WishlistItem` cascades on both foreign keys | R16
- app/products/[slug]/page.tsx:44-88 | 2-column grid: left `ProductGallery`; right brand, h1 name, description, price with availability, `AddToCartForm` and `WishlistHeart`; nothing below the grid; no cache | R6, R7
- app/products/[slug]/page.tsx:39 | reads the session with `(await auth())?.user?.id` | R7, R8
- features/products/services/product.service.ts:38-42 | `getBySlug(slug)` calls `notFound()` for a missing, inactive or variant-less product | R9, R17
- components/shared/pagination.tsx | product list pagination by URL links | R11
- app/products/(list)/page.tsx | product list using that pagination; no cache | R11, R17
- ARCHITECTURE.md:77 | Server Actions: auth check -> Zod validation -> service -> `ActionResult<T>` -> `revalidatePath` | R9, R10
- features/wishlist/actions/add-to-wishlist.action.ts | example Server Action of that pattern | R9, R10
- lib/actions/to-action-result.ts | `toActionResult` maps ZodError to `validation` field errors, `AppError` to `auth`/`business` with message `errors.<CODE>` | R5, R9, R10
- lib/errors/app-error.ts | `AppErrorCode` union and `AppErrors` factory | R9, R10
- i18n/pl/common/errors.json | Polish error messages | R9, R10, R15
- i18n/en/common/errors.json | English error messages | R9, R10, R15
- components/form/form-textarea.tsx | `FormTextarea` react-hook-form wrapper | R7
- features/auth/components/login-form.tsx:42 | server field errors applied with `setError` | R5
- lib/date/format.ts | `formatDate(value, locale)` | R13
- i18n/messages.ts | message files registered by hand | R15
- i18n/keys.test.ts | every PL file except admin needs an EN counterpart with the same leaf keys | R15
- prisma/migrations/20261218120000_add_order_locale/migration.sql | example CHECK constraint added as raw SQL, as defense in depth next to Zod | R3, R4
- prisma/schema.prisma | comment block at the top lists the CHECK constraints | R3, R4
- prisma/seed.ts | seed data, stays unchanged | R1
- tests/integration/wishlist-add.integration.test.ts | integration test pattern: real database, action called directly, mocked session | R1, R2, R9, R10
- tests/e2e/wishlist.spec.ts | Playwright pattern that creates its own account and cleans up | R7, R8, R11

## Phases

Shared by all phases:

- Eligibility, one review per product, content rules, display without author data, data lifecycle, language rule, unchanged seed and the out-of-scope list are as in I3-I19 above.
- The shop texts exist in Polish and English; the admin panel is Polish only, like the rest of the panel (`features/admin/CLAUDE.md`, `NAMESPACES_WITHOUT_EN = {"admin"}`).
- Average and count are computed only from visible reviews (issue #79 acceptance criterion).

### P1 - Writing and listing reviews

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
