# features/wishlist

- Adding a product that is inactive, has no variants, or does not exist fails with `AppErrors.wishlistProductUnavailable()`; the user sees "Ten produkt jest niedostępny" (`WISHLIST_PRODUCT_UNAVAILABLE` in `i18n/pl/common/errors.json`).
- Adding a product that is already on the list succeeds and writes no second row (`createIfAbsent` uses `skipDuplicates` on the unique `(userId, productId)`). The heart shows the database state.
- Removing a product that is not on the list succeeds (`deleteMany`, no error).
- Removal never checks the product: an inactive or deleted product can always be removed from the list.
- A guest clicking the heart goes to `/login?callbackUrl=<current path with query>` and nothing is added after login. The add and remove actions require a `CUSTOMER` or `ADMIN` session (`requireRole`).
