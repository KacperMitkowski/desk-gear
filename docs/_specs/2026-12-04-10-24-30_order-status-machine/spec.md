# #46 Orders, phase P1 - order status state machine

Allowed order status transitions, with history and stock return on cancel, behind a single `changeStatus` service function (GitHub #46 "Zamówienia: state machine statusów + tworzenie w transakcji z dekrementacją stanu"; this run builds P1 only, P2 is a later run).

## Goal

The models `Order`, `OrderItem`, `OrderStatusChange` and the enum `OrderStatus` (PENDING, PAID, PROCESSING, SHIPPED, DELIVERED, CANCELLED) have existed since #23, but nothing in the code changes an order's status. The upcoming checkout (#47, fake payment PENDING->PAID inside order creation) and admin order management (#53, status changes and cancel) both need a single, safe way to change status that keeps a history and keeps stock consistent.

## Requirements

- R1: Only these transitions are allowed: PENDING->PAID, PENDING->CANCELLED, PAID->PROCESSING, PAID->CANCELLED, PROCESSING->SHIPPED, PROCESSING->CANCELLED, SHIPPED->DELIVERED. DELIVERED and CANCELLED are terminal. Every other pair, including a transition to the same status, is not allowed (see D1).
- R2: `changeStatus(orderId, toStatus, { changedById?, reason? })` in the new orders feature changes the order's status on a transition allowed by R1 and returns `{ status }` with the new status (see D2).
- R3: Every order status change goes only through `changeStatus` (ARCHITECTURE.md §9.3).
- R4: `changeStatus` runs inside a transaction passed in from outside; called without one, it runs in its own transaction. Reason: P2 will call it inside its order-creation transaction.
- R5: Every allowed transition writes exactly one `OrderStatusChange` row: `fromStatus` = previous status, `toStatus` = new status, `changedById` = the given user id or null, `reason` = the given reason or null.
- R6: `changeStatus` does not check roles; a change without `changedById` (system changes such as order creation or fake payment) is stored with `changedById` null (see D3).
- R7: A transition not allowed by R1 throws an AppError with the new code `ORDER_INVALID_STATUS_TRANSITION` and params `{ from, to }` (enum values), and changes neither the order nor its status history (see D4).
- R8: The new code has a factory in `AppErrors` and the Polish error text "Ta zmiana statusu zamówienia jest niedozwolona"; params `{ from, to }` stay on the error for logs and tests (see D5).
- R9: For a non-existent order id, `changeStatus` calls Next.js `notFound()` (see D6).
- R10: A transition to CANCELLED (from PENDING, PAID or PROCESSING) increases each variant's `stockQuantity` by the quantity of every `OrderItem` of that order, in the same transaction as the status change (see D7).

## Out of scope

- Server actions and UI.
- Role checks (they belong to the server actions of #47 and #53).
- Polish status labels.
- Order creation (P2).
- Cookies.

## Must not change

- Existing cart, auth and product behaviour and their tests.
- The existing unused code `ORDER_CANNOT_BE_CANCELLED` stays untouched.
- `toActionResult` keeps mapping an AppError to `errors.<code>` with params, so the new code reaches the UI later with only the code, the factory and the text from R8.

## Decisions

- D1: Cancelling is allowed from PENDING, PAID and PROCESSING but not from SHIPPED; rejected: forbidding PROCESSING->CANCELLED, and allowing SHIPPED->CANCELLED; reason: cancelling is possible until the parcel is shipped.
- D2: `changeStatus` returns `{ status }`; rejected: returning void; reason: the admin order view (#53) can show the new status right after the change without another database read.
- D3: No role check in the service; rejected: the service checking that `changedById` is an ADMIN; reason: role checks belong to the server actions of #47 and #53.
- D4: A new code `ORDER_INVALID_STATUS_TRANSITION` for every not-allowed transition; rejected: using the existing `ORDER_CANNOT_BE_CANCELLED` for transitions to CANCELLED; reason: every not-allowed transition comes from one transition table, so one code keeps the service and tests simple; cancelling is not a special case.
- D5: One generic Polish text without status names; rejected: adding Polish status names to i18n and putting them in params; reason: i18n has no Polish status names, enum values (e.g. PAID) in a Polish sentence would be unreadable, and status names belong to the admin UI scope.
- D6: A missing order ends in `notFound()`; rejected: throwing an internal error; reason: ARCHITECTURE.md says a missing record is not an AppError, and `productService.getBySlug` does the same.
- D7: Cancelling returns stock; rejected: leaving stock unchanged for manual admin correction; reason: order creation (P2) decrements stock.

## Contracts

```
AppError code: ORDER_INVALID_STATUS_TRANSITION
params: { from: OrderStatus, to: OrderStatus }
pl text: "Ta zmiana statusu zamówienia jest niedozwolona"
```

## Constraints

- The orders feature has a service, a repository and types; services are named function exports (not objects), laid out as in the cart feature.
- CI coverage thresholds stay met: global 60% lines, feature services 80% lines, feature actions 80% lines.

## Tests

Integration tests on the real database (vitest project `integration`, sequential files) at the `changeStatus` seam. Orders for these tests are created directly in the database with Prisma. Each test file uses unique keys for its own data and its own `purgeTestData()` in beforeAll/afterAll, as existing integration tests do; there are no shared factories. Unit tests are allowed for the pure transition table.

## Phases

Shared facts:

- Feature `features/orders` (service, repository, types), named function exports.
- Allowed transitions: PENDING->PAID, PENDING->CANCELLED, PAID->PROCESSING, PAID->CANCELLED, PROCESSING->SHIPPED, PROCESSING->CANCELLED, SHIPPED->DELIVERED; DELIVERED and CANCELLED terminal.
- Every status change goes through `changeStatus`, which also runs inside a transaction passed from outside.
- Error codes with Polish texts in i18n/pl/common/errors.json: `ORDER_INVALID_STATUS_TRANSITION` {from,to} "Ta zmiana statusu zamówienia jest niedozwolona"; `ORDER_ITEM_UNAVAILABLE` {productName, available, requested} "Produkt {productName} jest niedostępny w zamówionej ilości (dostępne: {available} szt., w koszyku: {requested})"; `CART_EMPTY` with factory `AppErrors.cartEmpty()` "Twój koszyk jest pusty". `ORDER_CANNOT_BE_CANCELLED` untouched.
- No server actions, no UI, no guest cookie handling; role checks belong to actions in #47 and #53.

### P1 - State machine statusów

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
