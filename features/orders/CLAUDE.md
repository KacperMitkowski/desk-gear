# features/orders

- `changeStatus` takes the caller's transaction as `options.tx` and opens its own without it; pass `tx` when the status change must commit with other writes.
- The status update is guarded by `status = from`, so a concurrent change ends in `ORDER_INVALID_STATUS_TRANSITION` too, not a silent overwrite.
- A change to CANCELLED returns the items' quantities to stock in the same transaction, updating variants in ascending id order (the same order `placeOrder` locks them in).
- `placeOrder` writes the order, items, history rows, stock decrement and cart deletion in one transaction and passes that transaction to `changeStatus` for the PENDING -> PAID step.
- `placeOrder` locks the cart row first (an `updatedAt` write, as the cart's touch does), then the variant rows with `SELECT ... FOR UPDATE` in ascending id order; a concurrent second call with the same cart waits, finds no cart and throws `CART_EMPTY`. Keep this lock order to avoid deadlocks.
- The order number is built by the pure `buildOrderNumber` (Europe/Warsaw year) from the next `order_number_seq` value; `ORD-` seed numbers are never touched.
- `placeOrderAction` validates the input (`placeOrderSchema`) and, for a guest, clears the guest cart cookie and sets the order cookie; it fixes country "Polska", shipping `COURIER` at 0.00 and no invoice.
- The order cookie (`lib/orders/order-cookie.ts`) holds only the latest order number for 24 hours: a second guest order overwrites it, so the earlier order's thank-you page is no longer authorized. Its value is `{number}.{expiry}.{HMAC}` signed with `AUTH_SECRET` (`order-cookie-signature.ts`); read it only through `readOrderCookie`, never the raw cookie, because order numbers are sequential and guessable.
- Thank-you access (`getOrderForViewer`, used by `app/checkout/[orderNumber]/thank-you/page.tsx`): a logged-in user sees an order only when its `userId` equals theirs; a guest only when the order cookie holds this order number; everything else (unknown number, someone else's order, a logged-in user on a guest order, no or other cookie) is the same `notFound()` 404. The page lists items from the order snapshots.
