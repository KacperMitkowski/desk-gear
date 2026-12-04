# Outcome: #46 P2 - placeOrder: turning a cart into a paid order

Issue: #46

## Tasks

- T1 - Add the order_number_seq migration and placeOrder types: done afc52af
- T2 - Place a paid order from a cart with a DG order number: done c5ef0c2
- T3 - Refuse a missing or empty cart with CART_EMPTY: done 02d0d7d
- T4 - Refuse unavailable items with ORDER_ITEM_UNAVAILABLE: done e2f1d8b
- T5 - Lock the cart so a double submit creates one order: done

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
