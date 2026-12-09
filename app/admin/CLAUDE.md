# app/admin

- Keep `loading.tsx` only inside the route groups `(dashboard)/` and `orders/(list)/`, never directly in `app/admin/`, `app/admin/orders/` or `orders/[number]/`. A `loading.tsx` above or at `[number]` streams the page, so `notFound()` for an unknown order number answers 200 instead of 404 (the e2e "unknown order number answers 404" guards it).
- The order details page therefore has no skeleton of its own; its `error.tsx` stays.
