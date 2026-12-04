# features/orders

- `changeStatus` takes the caller's transaction as `options.tx` and opens its own without it; pass `tx` when the status change must commit with other writes.
- The status update is guarded by `status = from`, so a concurrent change ends in `ORDER_INVALID_STATUS_TRANSITION` too, not a silent overwrite.
- A change to CANCELLED returns the items' quantities to stock in the same transaction.
- `placeOrder` writes the order, items, history rows, stock decrement and cart deletion in one transaction and passes that transaction to `changeStatus` for the PENDING -> PAID step.
- The order number is built by the pure `buildOrderNumber` (Europe/Warsaw year) from the next `order_number_seq` value; `ORD-` seed numbers are never touched.
