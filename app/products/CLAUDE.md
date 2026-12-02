# app/products

- Keep `loading.tsx` only in `(list)/`. At this level it would wrap `[slug]` and stream the page, so `notFound()` answers 200 instead of 404.
- `error.tsx` stays here: the list and the product page share it.
- `[slug]/page.tsx` has no try/catch: `productService.getBySlug` calls `notFound()` itself (missing, inactive or variant-less product).
