# features/cart

- `AppErrors.insufficientStock(stock, inCart)`: `requested` carries the quantity already in the cart, not the added one, because the text reads "masz już {requested}".
- The service returns `guestToken` and the action sets the cookie; a logged-in user gets `null` and ignores the cookie.
- The repository returns raw stock and product activity; the service decides availability and `itemCount`.
- Guest cart merge (`mergeGuestIntoUser`) is called by `loginAction` in `features/auth/actions.ts`, which also clears the guest cookie there with `clearGuestCartCookie()`.
