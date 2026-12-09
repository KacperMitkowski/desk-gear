# features/admin

- Every Server Action of the admin panel starts with `await requireRole(["ADMIN"])` (`lib/auth/require-role.ts`) inside `toActionResult` (`lib/actions/to-action-result.ts`): the proxy and `app/admin/layout.tsx` guard only the pages, never a direct POST to an action.
- #51 (panel access) adds no wrapper for this rule: each admin action calls `requireRole` itself, and its integration test proves the rejection of a non-admin.
- `actions/change-order-status.action.ts` (`changeOrderStatusAction({ orderId, toStatus })`, requires ADMIN) is the first admin action: it calls `changeStatus` with the admin as author and revalidates the order list and `/admin/orders/[number]`.
- `actions/create-product.action.ts` (`createProductAction(input)`, requires ADMIN) parses `productFormSchema`, creates the product with its variants in one transaction via `createProduct` (a taken slug or SKU is a field error `PRODUCT_SLUG_TAKEN` at `slug` / `VARIANT_SKU_TAKEN` at `variants.{n}.sku`, nothing stored), revalidates `("/", "layout")` and returns `{ id }`.
- `app/admin/layout.tsx` re-checks access on the server for every /admin page: a session without user id goes to `/login?callbackUrl=` built from the proxy's `x-admin-path` header, accepted only as a relative /admin path passing `isSafeRedirectPath` (else `/admin`); a role other than ADMIN gets `notFound()`.
- Dashboard integration tests run on the shared seeded database (8 orders made at seed time, random variant stock 0-50): assert deltas or a fixed past `now`, never absolute counts.
- The role comes from the JWT, so a role change takes effect only after the user logs in again.
