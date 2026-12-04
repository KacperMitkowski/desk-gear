# Outcome: #46 P2 - placeOrder: turning a cart into a paid order

Issue: #46

## Summary

Delivered: `placeOrder(ctx, input)` turns a user's or guest's cart into a paid order in one transaction and returns `{ orderId, orderNumber }` (R1-R6). The order is created PENDING and moved to PAID through `changeStatus` with the reason "fake payment" (R4). The number is `DG-<Warsaw year>-<order_number_seq, at least 4 digits>`, using the new migration `20261204120000_add_order_number_seq` (R7). A missing or empty cart gives `CART_EMPTY` (R8). An inactive product or too little stock gives `ORDER_ITEM_UNAVAILABLE` and rolls everything back (R9, R10). Stock is decremented and the cart deleted (R11). A double submit creates one order (R12), and two carts competing for the last unit give one success and one `ORDER_ITEM_UNAVAILABLE` (R13). Seed `ORD-` numbers are untouched (R14). Tests: PASS.
Not delivered: none
Spec drift: none
Next: nothing

## Tasks

- T1 - Add the order_number_seq migration and placeOrder types: done afc52af
- T2 - Place a paid order from a cart with a DG order number: done c5ef0c2
- T3 - Refuse a missing or empty cart with CART_EMPTY: done 02d0d7d
- T4 - Refuse unavailable items with ORDER_ITEM_UNAVAILABLE: done e2f1d8b
- T5 - Lock the cart so a double submit creates one order: done 79177f5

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

### P2 - Składanie zamówienia (built)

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
