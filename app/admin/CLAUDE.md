# app/admin

- Keep `loading.tsx` only inside the route groups `(dashboard)/`, `orders/(list)/` and `products/(list)/`, never directly in `app/admin/`, `app/admin/orders/`, `app/admin/products/`, `orders/[number]/` or a future `products/[id]/`. A `loading.tsx` above or at `[number]` streams the page, so `notFound()` for an unknown order number answers 200 instead of 404 (the e2e "unknown order number answers 404" guards it); a future product `[id]` page must answer 404 for an unknown id the same way.
- The order details page therefore has no skeleton of its own; its `error.tsx` stays. The same holds for `error.tsx` of the products list: it sits in `products/(list)/`, never above a future `[id]` page.
