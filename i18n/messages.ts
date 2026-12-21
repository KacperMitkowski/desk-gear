import admin from "./pl/admin/admin.json"
import authLogin from "./pl/auth/login.json"
import authPasswordReset from "./pl/auth/password-reset.json"
import authRegister from "./pl/auth/register.json"
import cart from "./pl/cart/cart.json"
import checkout from "./pl/checkout/checkout.json"
import errors from "./pl/common/errors.json"
import forms from "./pl/common/forms.json"
import layout from "./pl/common/layout.json"
import nav from "./pl/common/nav.json"
import pages from "./pl/common/pages.json"
import pagination from "./pl/common/pagination.json"
import privacy from "./pl/common/privacy.json"
import terms from "./pl/common/terms.json"
import orders from "./pl/orders/orders.json"
import productsDetail from "./pl/products/detail.json"
import productsList from "./pl/products/list.json"
import reviews from "./pl/reviews/reviews.json"
import wishlist from "./pl/wishlist/wishlist.json"
import authLoginEn from "./en/auth/login.json"
import authPasswordResetEn from "./en/auth/password-reset.json"
import authRegisterEn from "./en/auth/register.json"
import cartEn from "./en/cart/cart.json"
import checkoutEn from "./en/checkout/checkout.json"
import errorsEn from "./en/common/errors.json"
import formsEn from "./en/common/forms.json"
import layoutEn from "./en/common/layout.json"
import navEn from "./en/common/nav.json"
import pagesEn from "./en/common/pages.json"
import paginationEn from "./en/common/pagination.json"
import privacyEn from "./en/common/privacy.json"
import termsEn from "./en/common/terms.json"
import ordersEn from "./en/orders/orders.json"
import productsDetailEn from "./en/products/detail.json"
import productsListEn from "./en/products/list.json"
import reviewsEn from "./en/reviews/reviews.json"
import wishlistEn from "./en/wishlist/wishlist.json"

// Namespace `auth` zbiera klucze logowania, rejestracji i resetu hasła (rozłączne podobiekty: login.*, register.*, forgotPassword.*, resetPassword.*, resetEmail.*;
// wspólne komunikaty hasła z rejestracji i resetu leżą w errors.* z login.json).
const auth = { ...authLogin, ...authRegister, ...authPasswordReset }

// Namespace `products` — klucze listy (PLP, `list.*`) i strony produktu (PDP, `detail.*`); pliki trzymają już zagnieżdżenie.
const products = { ...productsList, ...productsDetail }

// Namespace = nazwa pliku. Kolejne featurey dokładać tu jako importy (np. i18n/pl/products/...).
export const messages = {
  errors,
  forms,
  nav,
  layout,
  pages,
  pagination,
  terms,
  privacy,
  auth,
  products,
  cart,
  checkout,
  orders,
  admin,
  wishlist,
  reviews,
} as const

export type Messages = typeof messages

// Kolektor EN: nakładany przez i18n/request.ts na komunikaty PL (brakujący klucz pokazuje tekst PL, R9).
// Typ wynika z polskiego kolektora, więc klucz brakujący w pliku EN wywraca `tsc` (R13); panel admina nie ma odpowiednika EN (D2).
export const messagesEn: Omit<Messages, "admin"> = {
  errors: errorsEn,
  forms: formsEn,
  nav: navEn,
  layout: layoutEn,
  pages: pagesEn,
  pagination: paginationEn,
  terms: termsEn,
  privacy: privacyEn,
  auth: { ...authLoginEn, ...authRegisterEn, ...authPasswordResetEn },
  products: { ...productsListEn, ...productsDetailEn },
  cart: cartEn,
  checkout: checkoutEn,
  orders: ordersEn,
  wishlist: wishlistEn,
  reviews: reviewsEn,
}
