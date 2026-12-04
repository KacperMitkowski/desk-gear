# features/orders

- `changeStatus` takes the caller's transaction as `options.tx` and opens its own without it; pass `tx` when the status change must commit with other writes.
- The status update is guarded by `status = from`, so a concurrent change ends in `ORDER_INVALID_STATUS_TRANSITION` too, not a silent overwrite.
- A change to CANCELLED returns the items' quantities to stock in the same transaction, updating variants in ascending id order (the same order `placeOrder` locks them in).
- `placeOrder` writes the order, items, history rows, stock decrement and cart deletion in one transaction and passes that transaction to `changeStatus` for the PENDING -> PAID step.
- `placeOrder` locks the cart row first (an `updatedAt` write, as the cart's touch does), then the variant rows with `SELECT ... FOR UPDATE` in ascending id order; a concurrent second call with the same cart waits, finds no cart and throws `CART_EMPTY`. Keep this lock order to avoid deadlocks.
- The order number is built by the pure `buildOrderNumber` (Europe/Warsaw year) from the next `order_number_seq` value; `ORD-` seed numbers are never touched.
