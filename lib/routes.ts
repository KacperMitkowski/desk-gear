// Centralna mapa ścieżek aplikacji. Cel: koniec ze stringami inline ("/login", "/account") w
// akcjach, formularzach, redirectach — typo nie skompiluje się, refactor (zmiana nazwy ścieżki)
// to jedno miejsce, nie grep po całym repo. `as const` daje literal types — `ROUTES.LOGIN`
// jest typu `"/login"`, nie `string`, więc TypeScript widzi konkretne wartości w narrowingu.
//
// Dodawaj kolejne ścieżki w miarę potrzeby, NIE budujemy mapy "na zapas".
export const ROUTES = {
  HOME: "/",
  PRODUCTS: "/products",
  CART: "/cart",
  CHECKOUT: "/checkout",
  // Strona podziękowania po złożeniu zamówienia: `/checkout/[orderNumber]/thank-you`.
  CHECKOUT_THANK_YOU: (orderNumber: string) => `/checkout/${orderNumber}/thank-you`,
  // Strona ponownej płatności za zamówienie PENDING: `/checkout/[orderNumber]/payment`; cel `cancel_url` Stripe Checkout.
  CHECKOUT_PAYMENT: (orderNumber: string) => `/checkout/${orderNumber}/payment`,
  // Pobranie PDF faktury zamówienia: `/orders/[orderNumber]/invoice`.
  ORDER_INVOICE: (orderNumber: string) => `/orders/${orderNumber}/invoice`,
  LOGIN: "/login",
  // Historia zamówień zalogowanego klienta i adres szczegółów zamówienia: `/account/orders/[orderNumber]`.
  ACCOUNT_ORDERS: "/account/orders",
  ACCOUNT_ORDER: (orderNumber: string) => `/account/orders/${orderNumber}`,
  // Lista życzeń zalogowanego klienta.
  ACCOUNT_WISHLIST: "/account/wishlist",
  REGISTER: "/register",
  ADMIN: "/admin",
  // Lista zamówień w panelu i szczegóły zamówienia: `/admin/orders/[orderNumber]`.
  ADMIN_ORDERS: "/admin/orders",
  ADMIN_ORDER: (orderNumber: string) => `/admin/orders/${orderNumber}`,
  // Lista produktów w panelu, strona dodawania produktu i edycji po id: `/admin/products/[id]`.
  ADMIN_PRODUCTS: "/admin/products",
  ADMIN_PRODUCT_NEW: "/admin/products/new",
  ADMIN_PRODUCT: (id: string) => `/admin/products/${id}`,
  // Lista opinii w panelu (moderacja).
  ADMIN_REVIEWS: "/admin/reviews",
  FORGOT_PASSWORD: "/forgot-password",
  RESET_PASSWORD: "/reset-password",
  TERMS: "/terms",
  PRIVACY: "/privacy",
} as const
