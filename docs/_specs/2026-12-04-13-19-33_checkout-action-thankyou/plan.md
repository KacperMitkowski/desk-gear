Invoke the viber:spec-implementor skill to implement this plan.

# #47 Checkout P1: order placing action and thank-you page

Spec: docs/\_specs/2026-12-04-13-19-33_checkout-action-thankyou/spec.md
Plan: C:/Users/Dell/.claude/plans/sprightly-questing-comet-of-9f83ff13-ce3a-4c1f-bc11-494545d17dc4.md
Issue: #47
ADR: .temp/viber/2026-12-04-13-19-33_checkout-action-thankyou/adr/20261204132901-order-confirmation-access-cookie.md

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3

## Tasks

### T1 - Add the checkout Zod schema for the order input

Delivers: The checkout input (Contracts) is accepted or rejected by one shared schema with Polish messages, ready for the action and a later form.
Covers: R3, R5, D2
Files: +features/orders/schemas.ts, +features/orders/schemas.test.ts, i18n/pl/common/errors.json
Blocked-by: none
TDD: required
Tests: unit
Seam: placeOrderSchema | features/orders/schemas.test.ts
Model: sonnet
DoD:

- `placeOrderSchema` in features/orders/schemas.ts parses a valid input of the Contracts shape and returns it with leading and trailing spaces trimmed on every text field, together with its exported input type (R3).
- An invalid email, and fullName, line1 and city below or above their R3 lengths, each fail parsing with an issue on that field's path (R3).
- line2 longer than 200 characters fails; line2 missing or an empty string (also after trimming) parses as absent (R3).
- postalCode `00-950` parses; `00950`, `0-950`, `00-95a` and ` 00-9500` fail with an issue on `shippingAddress.postalCode` (R3, D2).
- The postal code format issue carries a message key that resolves to a Polish text in i18n/pl/common/errors.json; the other issues use the global zod error map (R5).
  Verify: npx vitest run --project=unit features/orders/schemas.test.ts => all tests pass

### T2 - Add placeOrderAction placing the order from the cart

Delivers: Calling the checkout action with a cart and valid data places a PAID order, clears the guest cart, refreshes the header badge and returns the thank-you URL; bad data or a bad cart returns an error and saves nothing.
Covers: R1, R2, R4, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, D1, D3, D7, D8
Files: +features/orders/actions/place-order.action.ts, +lib/orders/order-cookie.ts, lib/routes.ts, features/cart/context.ts, lib/cart/guest-cookie.ts, features/orders/CLAUDE.md, +tests/integration/checkout-place-order.integration.test.ts
Blocked-by: T1
TDD: required
Tests: integration
Seam: placeOrderAction | tests/integration/checkout-place-order.integration.test.ts
Model: sonnet
DoD:

- For a guest with a cart and valid input, `placeOrderAction` in features/orders/actions/place-order.action.ts (cart context first, then `placeOrderSchema`, wrapped by `toActionResult`, R1) returns a successful `ActionResult` whose data is the URL built by a new thank-you route constant in lib/routes.ts, `/checkout/{orderNumber}/thank-you`, and does not redirect (R15, R16 route constant).
- The order saved by that call has shipping address country "Polska" (R2, D1), shipping method `COURIER` and shipping 0.00 (R6, D3, D7), `invoiceRequired` false, no billing address and no VAT id (R7).
- On guest success the `__dg_guest_cart` cookie is cleared (R12) and an httpOnly cookie defined in lib/orders/order-cookie.ts holds the order number with a 24-hour lifetime (R13); a second guest order overwrites it with the new number and a fresh 24 hours (R13, D8).
- On success the layout is revalidated the same way the cart actions do it (R14).
- A logged-in user's cart is used as the owner and the order is saved with their `userId`, with no role check: a customer and an admin both succeed (R10, R11).
- Input with an invalid postal code returns `type: "validation"` with `fieldErrors` keyed by nested path (the postal code under the shipping address); no order is created and the cart is unchanged (R4).
- An empty cart returns the business error `CART_EMPTY` with message `errors.CART_EMPTY`, and no order is created (R8).
- A cart item beyond available stock returns `ORDER_ITEM_UNAVAILABLE` with message `errors.ORDER_ITEM_UNAVAILABLE` and params `{ productName, available, requested }`; no order is created and stock is unchanged (R9).
- features/orders/CLAUDE.md notes that `placeOrderAction` validates input and handles the guest cart and order cookies, and that the order cookie holds only the latest order number (R13).
  Verify: npx vitest run --project=integration tests/integration/checkout-place-order.integration.test.ts => all tests pass

### T3 - Add the thank-you page with owner and guest-cookie access

Delivers: After placing an order, its owner (the logged-in user, or the guest holding the order cookie) sees a Polish thank-you page with the order's details and items; anyone else gets 404.
Covers: R6, R13, R16, R17, R18, R19, D4, D5
Files: features/orders/repositories/order.repository.ts, features/orders/services/order.service.ts, features/orders/types.ts, +app/checkout/[orderNumber]/thank-you/page.tsx, i18n/pl/checkout/checkout.json, features/orders/CLAUDE.md, ARCHITECTURE.md, +tests/integration/checkout-thank-you.integration.test.ts
Blocked-by: T2
TDD: required
Tests: integration
Seam: thank-you page at app/checkout/[orderNumber]/thank-you/page.tsx | tests/integration/checkout-thank-you.integration.test.ts
UI: layout-spacing, typography, accessibility
Model: sonnet
DoD:

- A new repository read returns an order by its order number together with its items (snapshots), and null for an unknown number (R18).
- A logged-in user opening the page for an order with their `userId` gets the page rendered with the heading "Dziękujemy za zamówienie", the order number, status "Opłacone", the order email, the shipping address, each item's product name, variant attributes, quantity and unit price from the snapshots, subtotal, shipping "Kurier" 0,00 zł and total via `formatMoney`, and a link "Kontynuuj zakupy" to `/products`; all texts come from i18n/pl/checkout/checkout.json, whose placeholder keys stay (R16, R6, D5).
- A guest whose order cookie (lib/orders/order-cookie.ts) holds this order number gets the same page (R17, D4).
- The page responds 404 (via `notFound()`) for an unknown number, another user's order, a logged-in user opening a guest order, a guest with no cookie, and a guest whose cookie holds a different number, including an earlier order after the cookie was overwritten by a newer one (R17, R13).
- ARCHITECTURE.md section 9.1 steps 3-4 describe `placeOrderAction` (validation, cookies, layout refresh, returned URL) and the thank-you page with its access rules as built (R19).
- features/orders/CLAUDE.md notes the thank-you access contract: owner by `userId`, guest by the order cookie number, 404 otherwise (R17).
  Verify: npx vitest run --project=integration tests/integration/checkout-thank-you.integration.test.ts => all tests pass
