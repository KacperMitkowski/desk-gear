Invoke the viber:spec-implementor skill to implement this plan.

# #46 P2 - placeOrder: turning a cart into a paid order

Spec: docs/\_specs/2026-12-04-11-46-42_place-order/spec.md
Plan: C:/Users/Dell/.claude/plans/sprightly-questing-comet-of-9f83ff13-ce3a-4c1f-bc11-494545d17dc4.md
Issue: #46

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5

## Tasks

### T1 - Add the order_number_seq migration and placeOrder types

Delivers: The database has the sequence `order_number_seq` and the orders feature exports the `placeOrder` input and result types of Contracts.
Covers: D5, D6
Files: features/orders/types.ts
Blocked-by: none
TDD: none (shape)
Tests: none
Seam: none
Model: haiku
DoD:

- A new Prisma migration folder in `prisma/migrations`, ordered after `20260602122513_add_cart_owner_check_and_status_index`, holds only the SQL creating the sequence `order_number_seq` and changes no existing data; `prisma/schema.prisma` is unchanged; the coder reports the folder in `FILES:`.
- The migration is applied to the local database, and `SELECT nextval('order_number_seq')` returns a number.
- `features/orders/types.ts` exports `OrderAddress`, `PlaceOrderInput` and `PlaceOrderResult` as Contracts gives them, with amounts typed as `Money`.
  Verify: npx prisma migrate status => Database schema is up to date!

### T2 - Place a paid order from a cart with a DG order number

Delivers: Calling `placeOrder` for a user or guest with a filled cart creates a PAID order with item snapshots, totals and a `DG-<year>-<n>` number, decrements stock and deletes the cart.
Covers: R1, R2, R4, R5, R6, R7, R11, R14, D1, D2, D3, D4, D7
Files: features/orders/services/order.service.ts, features/orders/repositories/order.repository.ts, +features/orders/services/order-number.ts, +features/orders/services/order-number.test.ts, +tests/integration/order-place.integration.test.ts, features/orders/CLAUDE.md, ARCHITECTURE.md
Blocked-by: T1
TDD: required
Tests: integration
Seam: placeOrder(ctx, input) in features/orders/services/order.service.ts | tests/integration/order-place.integration.test.ts, features/orders/services/order-number.test.ts
Model: sonnet
DoD:

- `placeOrder` for a user ctx with a filled cart returns `{ orderId, orderNumber }` (R1) of an order that stores the input fields as given and the ctx `userId` (R2); for a guest ctx by `guestToken` the order has `userId` null.
- The order ends PAID with exactly two history rows, `null -> PENDING` and `PENDING -> PAID` with reason "fake payment", both with `changedById` null, the second written by `changeStatus` given the transaction (R4).
- Each order item holds the cart quantity, the variant's `priceGross` as `unitPrice`, the product name and the variant attributes as snapshots (R5); `subtotal`, `shipping` and `total` follow R6 exactly, checked on a case with fractional prices.
- `features/orders/services/order-number.ts` exports a pure function building the order number of R7 from the creation moment and the sequence value; its unit test in `features/orders/services/order-number.test.ts` gets `DG-2027-0001` from 2026-12-31T23:30:00Z with value 1, `DG-2026-0042` from 2026-06-01 with value 42, and `DG-2026-12345` from 2026-06-01 with value 12345 (R7, D4).
- `placeOrder` builds `orderNumber` with that function from the next `order_number_seq` value; two orders in a row get consecutive numbers (R7, D5).
- After the call each variant's `stockQuantity` is lower by its cart quantity, and the cart and its items no longer exist (R11).
- An order with an `ORD-` number created in the test keeps its number after `placeOrder` runs (R14).
- `features/orders/CLAUDE.md` notes that `placeOrder` writes everything in one transaction and passes it to `changeStatus`; `ARCHITECTURE.md` describes the checkout flow and the order number as R7 gives them (around lines 1765-1773) and the `changeStatus`-with-transaction note (around line 1799).
  Verify: npx vitest run features/orders/services/order-number.test.ts tests/integration/order-place.integration.test.ts => all tests pass

### T3 - Refuse a missing or empty cart with CART_EMPTY

Delivers: `placeOrder` with no cart, a guest without a token, or an empty cart throws `CART_EMPTY` with the Polish text and saves nothing.
Covers: R8, R3, D9
Files: lib/errors/app-error.ts, lib/errors/app-error.test.ts, i18n/pl/common/errors.json, features/orders/services/order.service.ts, features/orders/repositories/order.repository.ts, tests/integration/order-place.integration.test.ts, ARCHITECTURE.md
Blocked-by: T2
TDD: required
Tests: integration
Seam: placeOrder(ctx, input) in features/orders/services/order.service.ts | tests/integration/order-place.integration.test.ts, lib/errors/app-error.test.ts
Model: sonnet
DoD:

- `AppErrors.cartEmpty()` returns an AppError with code `CART_EMPTY`, and `CART_EMPTY` has the Polish text of R8 in `i18n/pl/common/errors.json`; `ORDER_CANNOT_BE_CANCELLED` is untouched.
- `placeOrder` for a user with no cart, for a guest ctx with no token, and for a cart with no items throws `CART_EMPTY` (R8).
- In each of these cases no order, order item or history row is created and no `order_number_seq`-numbered order appears (R3).
- `ARCHITECTURE.md` lists `AppErrors.cartEmpty()` among the factories (around line 1172).
  Verify: npx vitest run lib/errors/app-error.test.ts tests/integration/order-place.integration.test.ts => all tests pass

### T4 - Refuse unavailable items with ORDER_ITEM_UNAVAILABLE

Delivers: `placeOrder` with an inactive product or too little stock throws `ORDER_ITEM_UNAVAILABLE` naming the first failing item, leaves everything unchanged, and of two carts racing for the last unit only one succeeds.
Covers: R9, R10, R13, R3, D10, D11
Files: lib/errors/app-error.ts, lib/errors/app-error.test.ts, i18n/pl/common/errors.json, features/orders/services/order.service.ts, features/orders/repositories/order.repository.ts, tests/integration/order-place.integration.test.ts, ARCHITECTURE.md
Blocked-by: T2
TDD: required
Tests: integration
Seam: placeOrder(ctx, input) in features/orders/services/order.service.ts | tests/integration/order-place.integration.test.ts, lib/errors/app-error.test.ts
Hard: concurrency - variant rows locked FOR UPDATE in ascending id order must make two racing orders for the last unit end in one success and one ORDER_ITEM_UNAVAILABLE without deadlock.
Model: opus
DoD:

- A new code `ORDER_ITEM_UNAVAILABLE` and its factory carry params `{ productName, available, requested }` and the Polish text of R9 in `i18n/pl/common/errors.json`, interpolating all three params.
- A cart item whose variant `stockQuantity` is lower than its quantity makes `placeOrder` throw `ORDER_ITEM_UNAVAILABLE` with `available` = the stock and `requested` = the cart quantity (R9, R10).
- A cart item of an inactive product makes it throw with `available` = 0 (R10, D11).
- In a cart with two failing items the error names the one with the lower variant id (R9).
- After each refusal stock, the cart with its items and the orders are unchanged, though the failing item is checked after another item would already pass (R3, R9).
- Two concurrent `placeOrder` calls from different carts for the last unit of a variant: exactly one returns an order, the other throws `ORDER_ITEM_UNAVAILABLE`, and the variant's stock ends at 0 (R13).
- `ARCHITECTURE.md` lists `ORDER_ITEM_UNAVAILABLE` in the AppErrorCode list (around line 1156) and its factory (around line 1172), and describes the variant `SELECT FOR UPDATE` in `placeOrder` (around line 3248) as the Constraints give it.
  Verify: npx vitest run lib/errors/app-error.test.ts tests/integration/order-place.integration.test.ts => all tests pass

### T5 - Lock the cart so a double submit creates one order

Delivers: Two concurrent `placeOrder` calls with the same cart create exactly one order; the second waits and throws `CART_EMPTY`.
Covers: R12, D8
Files: features/orders/services/order.service.ts, features/orders/repositories/order.repository.ts, tests/integration/order-place.integration.test.ts, features/orders/CLAUDE.md
Blocked-by: T3, T4
TDD: required
Tests: integration
Seam: placeOrder(ctx, input) in features/orders/services/order.service.ts | tests/integration/order-place.integration.test.ts
Hard: concurrency - the cart row lock at the start of the transaction must make the second call wait for the first to commit and then find no cart.
Model: opus
DoD:

- Two concurrent `placeOrder` calls with the same cart: exactly one returns an order, the other throws `CART_EMPTY`, only one order exists for that cart's items and stock is decremented once (R12).
- `features/orders/CLAUDE.md` notes that `placeOrder` locks the cart row first, then the variants in ascending id order.
  Verify: npx vitest run --project=integration tests/integration/order-place.integration.test.ts => all tests pass
