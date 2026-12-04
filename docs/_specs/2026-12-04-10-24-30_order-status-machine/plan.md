Invoke the viber:spec-implementor skill to implement this plan.

# #46 P1 - order status state machine behind changeStatus

Spec: docs/\_specs/2026-12-04-10-24-30_order-status-machine/spec.md
Plan: C:/Users/Dell/.claude/plans/sprightly-questing-comet-of-9f83ff13-ce3a-4c1f-bc11-494545d17dc4.md
Issue: #46

## Order

- Wave 1: T1
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5

## Tasks

### T1 - Add ORDER_INVALID_STATUS_TRANSITION error code and text

Delivers: An `AppErrors` factory produces the `ORDER_INVALID_STATUS_TRANSITION` error with params `{ from, to }`, and its Polish text exists for `errors.<code>`.
Covers: R8, D5
Files: lib/errors/app-error.ts, i18n/pl/common/errors.json, lib/errors/app-error.test.ts, ARCHITECTURE.md
Blocked-by: none
TDD: none (shape)
Tests: unit
Seam: AppErrors factory for ORDER_INVALID_STATUS_TRANSITION | lib/errors/app-error.test.ts
Model: haiku
DoD:

- `ORDER_INVALID_STATUS_TRANSITION` is a member of `AppErrorCode`, and its `AppErrors` factory, called with two `OrderStatus` values, returns an `AppError` with that code, params `{ from, to }` as in Contracts and no `field`; `ORDER_CANNOT_BE_CANCELLED` is unchanged.
- `i18n/pl/common/errors.json` holds the key `ORDER_INVALID_STATUS_TRANSITION` with the text from R8, and the test in `lib/errors/app-error.test.ts` asserts it beside the cart cases.
- The AppErrorCode list of ARCHITECTURE.md §6.3 names `ORDER_INVALID_STATUS_TRANSITION`.
  Verify: npx vitest run --project=unit lib/errors/app-error.test.ts => all tests pass

### T2 - Change order status on allowed transitions with history

Delivers: `changeStatus` moves an order along every transition R1 allows, returns `{ status }` and writes one status history row per change, in its own or a passed-in transaction.
Covers: R1, R2, R3, R4, R5, R6, D2, D3
Files: +features/orders/types.ts, +features/orders/transitions.ts, +features/orders/transitions.test.ts, +features/orders/repositories/order.repository.ts, +features/orders/services/order.service.ts, +tests/integration/order-change-status.integration.test.ts, ARCHITECTURE.md
Blocked-by: none
TDD: required
Tests: integration
Seam: changeStatus(orderId, toStatus, { changedById?, reason? }) | tests/integration/order-change-status.integration.test.ts, features/orders/transitions.test.ts
Model: sonnet
DoD:

- The transition table in `features/orders/transitions.ts` reports each of the seven pairs of R1 as allowed (unit test).
- For an order created with Prisma in each source status of R1, `changeStatus` to each allowed target sets the order's status to the target and returns `{ status }` equal to it (R2, D2).
- Each such change writes exactly one `OrderStatusChange` row with `fromStatus`, `toStatus`, `changedById` and `reason` as R5 states; given `changedById` and `reason` they are stored, without them both are null, and no role is checked (R6, D3).
- Called inside a `prisma.$transaction` that then throws, the change rolls back with it: the order keeps its previous status and has no new history row (R4); called without a transaction the change is committed and visible to a fresh read.
- `changeStatus` is a named export of `features/orders/services/order.service.ts`, the repository's status update is called from nowhere else, and ARCHITECTURE.md §9.3 names `changeStatus` with the signature of R2 (R3).
- The integration file uses unique keys for its data and its own `purgeTestData()` in beforeAll/afterAll, as the spec's Tests section states.
  Verify: npx vitest run features/orders/transitions.test.ts tests/integration/order-change-status.integration.test.ts => all tests pass

### T3 - Reject status transitions the table does not allow

Delivers: `changeStatus` on a pair R1 does not allow throws `ORDER_INVALID_STATUS_TRANSITION` and leaves the order and its history as they were.
Covers: R1, R7, D1, D4
Files: features/orders/transitions.ts, features/orders/transitions.test.ts, features/orders/services/order.service.ts, tests/integration/order-change-status.integration.test.ts
Blocked-by: T1, T2
TDD: required
Tests: integration
Seam: changeStatus(orderId, toStatus, { changedById?, reason? }) | tests/integration/order-change-status.integration.test.ts, features/orders/transitions.test.ts
Model: sonnet
DoD:

- The transition table reports every pair outside R1 as not allowed, including each same-status pair, every pair from DELIVERED and CANCELLED, and SHIPPED->CANCELLED (unit test, D1).
- `changeStatus` on a not-allowed pair rejects with an `AppError` of code `ORDER_INVALID_STATUS_TRANSITION` and params `{ from, to }` holding the enum values (R7, D4).
- After such a rejection the order keeps its status and has no new `OrderStatusChange` row (R7).
  Verify: npx vitest run features/orders/transitions.test.ts tests/integration/order-change-status.integration.test.ts => all tests pass

### T4 - End changeStatus on a missing order in notFound

Delivers: `changeStatus` for an order id that does not exist ends in Next.js `notFound()` instead of an AppError.
Covers: R9, D6
Files: features/orders/services/order.service.ts, features/orders/repositories/order.repository.ts, tests/integration/order-change-status.integration.test.ts
Blocked-by: T2
TDD: required
Tests: integration
Seam: changeStatus(orderId, toStatus, { changedById?, reason? }) | tests/integration/order-change-status.integration.test.ts
Model: sonnet
DoD:

- `changeStatus` with an id of no order rejects with the error `notFound()` from `next/navigation` throws, not an `AppError`, and no `OrderStatusChange` row is written (R9, D6).
  Verify: npx vitest run --project=integration tests/integration/order-change-status.integration.test.ts => all tests pass

### T5 - Return item quantities to stock when an order is cancelled

Delivers: Cancelling an order from PENDING, PAID or PROCESSING raises each ordered variant's stock by its ordered quantity, together with the status change.
Covers: R10, D7
Files: features/orders/repositories/order.repository.ts, features/orders/services/order.service.ts, tests/integration/order-change-status.integration.test.ts
Blocked-by: T2
TDD: required
Tests: integration
Seam: changeStatus(orderId, toStatus, { changedById?, reason? }) | tests/integration/order-change-status.integration.test.ts
Model: sonnet
DoD:

- For an order with `OrderItem`s created with Prisma in PENDING, PAID and PROCESSING, `changeStatus` to CANCELLED raises each variant's `stockQuantity` by the quantity of every `OrderItem` of that order, also when two items share a variant (R10, D7).
- A transition to any status other than CANCELLED leaves every variant's `stockQuantity` unchanged.
- Called inside a `prisma.$transaction` that then throws, the cancel rolls back the stock increase together with the status and history row (R10).
  Verify: npx vitest run --project=integration tests/integration/order-change-status.integration.test.ts => all tests pass
