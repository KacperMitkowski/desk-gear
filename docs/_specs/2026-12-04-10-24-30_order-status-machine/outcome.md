# Outcome: #46 P1 - order status state machine behind changeStatus

Issue: #46

## Summary

Delivered: `changeStatus(orderId, toStatus, { changedById?, reason? })` in `features/orders` moves an order along the allowed transitions and returns `{ status }` (R1, R2, R3). It runs in a transaction passed in from outside or in its own (R4). It writes one `OrderStatusChange` row per transition, with `changedById` null when none is given and no role check (R5, R6). A not-allowed transition throws `ORDER_INVALID_STATUS_TRANSITION` with `{ from, to }` and changes nothing (R7). The code has a factory in `AppErrors` and the Polish text (R8). A missing order ends in `notFound()` (R9). Cancelling returns item quantities to stock in the same transaction (R10). Tests passed (5/5 tasks done).
Not delivered: none
Spec drift: none
Next: nothing from the tasks. Open items are the stale §9.3 state diagram in ARCHITECTURE.md:1791, which still shows no cancel from PROCESSING (Minor finding left standing in `## Notes`), and the order-id format check (a non-UUID id makes Prisma throw P2007), which the server actions of #47 and #53 must do before calling `changeStatus`.

## Tasks

- T1 - Add ORDER_INVALID_STATUS_TRANSITION error code and text: done e09817f
- T2 - Change order status on allowed transitions with history: done 20332c4
- T3 - Reject status transitions the table does not allow: done 5c6e716
- T4 - End changeStatus on a missing order in notFound: done 64b8bf3
- T5 - Return item quantities to stock when an order is cancelled: done 16da536

## Notes

### Close

- final review | Minor | ARCHITECTURE.md:1791 | The §9.3 state diagram, left unchanged beside the line the build rewrote (1796), still draws cancel only from PENDING and PAID (`└──cancel──► CANCELLED ◄─cancel(admin)─┘` closing under PAID), while R1/D1 and `features/orders/transitions.ts:8` (`PROCESSING: ["SHIPPED", "CANCELLED"]`) allow PROCESSING->CANCELLED; the diagram is stale.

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
