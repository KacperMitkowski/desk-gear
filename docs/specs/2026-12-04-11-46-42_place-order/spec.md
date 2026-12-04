# #46 Zamówienia, phase P2 - składanie zamówienia

Placing an order from a cart: `placeOrder` turns the cart of a user or guest into a paid order in one transaction. This is phase P2 of GitHub issue #46 "Zamówienia: state machine statusów + tworzenie w transakcji z dekrementacją stanu"; P1 (the status state machine, `changeStatus`) is built and committed.

## Goal

There is no way to turn a cart into an order, so nothing creates an `Order` today. Checkout (#47) needs to call this from its server action, and order history (#49), the confirmation email (#50) and admin orders (#53) all depend on orders existing. Two customers ordering the last unit, or one customer submitting twice, must not oversell stock or create duplicate orders.

## Requirements

- R1: A new orders service function `placeOrder(ctx, input)` takes a cart context (a user by `userId` or a guest by `guestToken`) and the input of Contracts, creates one order from that cart and returns `{ orderId, orderNumber }` (D2).
- R2: The order stores `email`, `shippingMethod`, `shippingAddress`, `billingAddress`, `invoiceRequired` and `vatId` as given, without format validation (D1); `userId` is the ctx user, null for a guest.
- R3: Everything `placeOrder` writes (the order, its items, its history rows, the stock decrements and the cart deletion) is saved in one transaction: either all of it or nothing.
- R4: The order is created with status PENDING and a history row `null -> PENDING`; then, in the same transaction, it is moved to PAID through `changeStatus`, given that transaction, which writes the history row `PENDING -> PAID` with reason "fake payment". `changedById` is null in both rows (D3).
- R5: Each order item takes the cart quantity and snapshots the variant's current `priceGross` as `unitPrice` (the cart stores no price), the product name as `productNameSnapshot` and the variant attributes as `variantAttributesSnapshot`.
- R6: `subtotal` = sum of `unitPrice` x quantity over the items; `shipping` = `input.shippingCost`; `total` = `subtotal` + `shipping`. Money arithmetic is exact decimal, as in the cart service.
- R7: The order number has the format `DG-<year>-<n>`: `<year>` is the year of the order's creation moment in time zone Europe/Warsaw (D4); `<n>` is the next value of the Postgres sequence `order_number_seq`, zero-padded to at least 4 digits, with more digits above 9999, never reset per year (D5). Examples: DG-2026-0001, DG-2027-0002.
- R8: No cart for ctx, a guest ctx with no token, or a cart with no items: `placeOrder` throws AppError `CART_EMPTY`, created by a new factory `AppErrors.cartEmpty()`, and nothing is saved (D9). The existing code `CART_EMPTY` gets the Polish text "Twój koszyk jest pusty".
- R9: An item whose product is inactive, or whose variant `stockQuantity` is lower than the cart quantity, makes `placeOrder` throw a new AppError `ORDER_ITEM_UNAVAILABLE` with params `{ productName, available, requested }` for the first such item in ascending variant id order; the whole transaction rolls back, so stock, cart and orders stay unchanged (D10). Polish text: "Produkt {productName} jest niedostępny w zamówionej ilości (dostępne: {available} szt., w koszyku: {requested})".
- R10: In R9, `available` = 0 for an inactive product and the variant's `stockQuantity` for an active one; `requested` = the cart quantity (D11).
- R11: When all items pass R9, each variant's `stockQuantity` is decreased by its cart quantity, and the cart with its items is deleted.
- R12: Two concurrent `placeOrder` calls with the same cart: the second waits for the first; after the first commits it finds no cart and throws `CART_EMPTY` (R8). Exactly one order is created (D8).
- R13: Two concurrent `placeOrder` calls from different carts for the last unit of a variant: one succeeds, the other throws `ORDER_ITEM_UNAVAILABLE` (R9).
- R14: Seed orders keep their `ORD-…` numbers unchanged (D7).

## Out of scope

- Server actions and UI; guest cart cookie clearing (the #47 action does it).
- Role checks (they belong to the actions of #47 and #53).
- The list of shipping methods and their prices; address and NIP (`vatId`) validation (D1).
- Emails (#50) and Stripe.
- Separating preview databases from production (#56).

## Must not change

- P1 behaviour and its tests (`changeStatus`).
- Cart, auth and product behaviour and their tests.
- CI coverage thresholds: global 60% lines, feature services 80% lines, feature actions 80% lines.
- `ORDER_CANNOT_BE_CANCELLED` stays untouched.

## Decisions

- D1: `placeOrder` stores shipping method, shipping cost and addresses without validating them; rejected: #46 defining the shipping methods with prices, and #46 adding a Zod schema for addresses; reason: shipping methods, prices and form validation belong to checkout #47.
- D2: Return only `{ orderId, orderNumber }`; rejected: returning the whole order DTO; reason: checkout only needs the number to redirect to the thank-you page.
- D3: Create as PENDING, then move to PAID inside `placeOrder`; rejected: creating it directly as PAID with one history row, and leaving PENDING->PAID to checkout; reason: with Stripe in Phase 3 only the second step has to be removed.
- D4: The year in the order number follows Europe/Warsaw; rejected: UTC; reason: an order placed on 31 Dec 23:30 Polish time belongs to that year.
- D5: A single Postgres sequence, never reset per year; rejected: a per-year counter table with row locking, and a random suffix; reason: a sequence is collision-free under concurrency without extra locking.
- D6: The migration adding the sequence ships in P2 even though Vercel preview builds run `prisma migrate deploy` and may share the production `DATABASE_URL`; reason: the migration is additive; separating preview databases is #56, done before the first migration that alters existing tables (#48).
- D7: Seed orders keep `ORD-` numbers; rejected: renumbering them from the sequence; reason: `ORD-` numbers do not collide with `DG-`.
- D8: `placeOrder` itself protects against double submit by locking the cart; rejected: leaving double-submit protection to the checkout UI.
- D9: An empty or missing cart is the AppError `CART_EMPTY`; rejected: an internal error.
- D10: A new code `ORDER_ITEM_UNAVAILABLE` naming the product; rejected: reusing `PRODUCT_UNAVAILABLE` and `INSUFFICIENT_STOCK`; reason: those texts do not name the product, so in a multi-item cart the customer would not know which item failed.
- D11: `available` is 0 for an inactive product; rejected: always `stockQuantity`; reason: an inactive product cannot be bought whatever its stock.
- D12: P2 is delivered on branch `feature/task.46` into the open PR #61, and after P2 is built the PR description changes `refs #46` to `closes #46`; rejected: merging #61 first and opening a separate PR.

## Contracts

`placeOrder` input and result (amounts are `Money`):

```
OrderAddress     = { fullName, line1, line2?, city, postalCode, country }
PlaceOrderInput  = { email, shippingMethod: string, shippingCost: Money,
                     shippingAddress: OrderAddress, billingAddress?: OrderAddress,
                     invoiceRequired: boolean, vatId?: string }
PlaceOrderResult = { orderId, orderNumber }
```

New error code `ORDER_ITEM_UNAVAILABLE` with params `{ productName, available, requested }` (R9); factory `AppErrors.cartEmpty()` for the existing code `CART_EMPTY` (R8).

Database: new Postgres sequence `order_number_seq` (R7). The existing models `Order`, `OrderItem`, `ProductVariant`, `Product`, `Cart` and `CartItem` are used as they are.

## Constraints

- The sequence is added by a new Prisma SQL migration that only adds the sequence and changes no existing data (D6).
- At the start of the transaction `placeOrder` locks the cart row of ctx, as the cart's touch operation does (R12).
- Variant rows of the cart items are locked with `SELECT ... FOR UPDATE` in ascending variant id order, to avoid deadlocks, and each item is checked against its locked row (R9, R13).
- `ProductVariant.stockQuantity` has a database CHECK >= 0.

## Tests

Integration tests on the real database in the vitest project `integration`, whose files run sequentially, covering R1-R14 including the two concurrency cases R12 and R13. Each file uses unique keys for its data and its own `purgeTestData()` in beforeAll/afterAll, as existing integration tests do; data is created inline with Prisma (products need a category; the seed provides one).

## Phases

Shared facts:

- Feature `features/orders` (service, repository, types), named function exports.
- Allowed transitions: PENDING->PAID, PENDING->CANCELLED, PAID->PROCESSING, PAID->CANCELLED, PROCESSING->SHIPPED, PROCESSING->CANCELLED, SHIPPED->DELIVERED; DELIVERED and CANCELLED terminal.
- Every status change goes through `changeStatus`, which also runs inside a transaction passed from outside.
- Error codes with Polish texts in i18n/pl/common/errors.json: `ORDER_INVALID_STATUS_TRANSITION` {from,to} "Ta zmiana statusu zamówienia jest niedozwolona"; `ORDER_ITEM_UNAVAILABLE` {productName, available, requested} "Produkt {productName} jest niedostępny w zamówionej ilości (dostępne: {available} szt., w koszyku: {requested})"; `CART_EMPTY` with factory `AppErrors.cartEmpty()` "Twój koszyk jest pusty". `ORDER_CANNOT_BE_CANCELLED` untouched.
- No server actions, no UI, no guest cookie handling; role checks belong to actions in #47 and #53.

### P1 - State machine statusów (built)

- `changeStatus(orderId, toStatus, { changedById?, reason? })` changes status on an allowed transition and returns `{ status }`.
- Every transition writes an `OrderStatusChange` row (from, to, changedById or null, reason).
- A not-allowed transition throws `ORDER_INVALID_STATUS_TRANSITION` and changes neither the order nor its history.
- A non-existent order ends in `notFound()`.
- A transition to CANCELLED returns the `OrderItem` quantities to stock in the same transaction.
- Integration tests on the real database for the above, orders created directly in the database.

### P2 - Składanie zamówienia

- `placeOrder(ctx: CartContext, input)` with input `{ email, shippingMethod, shippingCost: Money, shippingAddress: OrderAddress, billingAddress?, invoiceRequired, vatId? }`, `OrderAddress` = `{ fullName, line1, line2?, city, postalCode, country }`; fields stored without format validation; userId from ctx; returns `{ orderId, orderNumber }`.
- Order created as PENDING (history `null -> PENDING`), then in the same transaction moved to PAID via `changeStatus` (history `PENDING -> PAID`, reason "fake payment").
- Items snapshot current `priceGross`, product name and variant attributes; `subtotal` = sum of items, `total` = subtotal + shippingCost.
- Order number `DG-<year in Europe/Warsaw>-<order_number_seq value, zero-padded to at least 4 digits>`, Postgres sequence in a new SQL migration, never reset per year.
- Variant stock decremented with `SELECT FOR UPDATE` (variants locked in ascending id order); cart deleted.
- Inactive product or stock below cart quantity: `ORDER_ITEM_UNAVAILABLE` for the first such item in variantId order, whole transaction rolled back.
- No cart or empty cart: `CART_EMPTY`, nothing saved.
- Two concurrent orders for the last unit: one succeeds, the other gets `ORDER_ITEM_UNAVAILABLE`.
- Double submit of the same cart: cart row locked; first call creates the order, second gets `CART_EMPTY`.
- Integration tests on the real database for the above.
