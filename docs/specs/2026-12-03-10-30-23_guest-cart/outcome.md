# Outcome: Koszyk P1 - dodawanie do koszyka z PDP i licznik w headerze

Issue: #29

## Summary

Delivered: gość i zalogowany klient dodaje produkt z PDP do koszyka (R1-R6, R10-R14): kontekst koszyka z sesji i cookie `__dg_guest_cart`, odczyt `getCart` z `itemCount` bez zapisu do bazy (R7-R9), `addToCartAction` z regułą stocku INSUFFICIENT_STOCK i komunikatem "Produkt jest niedostępny", polskie teksty błędów z parametrami (R15). PDP ma pole ilości 1..stan, blokadę przy stanie 0 oraz toasty sukcesu (z linkiem do /cart) i błędu (R16-R20). Header ma link do /cart przez ROUTES.CART, badge (ukryty przy 0, "99+") i aria-label (R21-R23). Wszystkie 5 tasków done, testy PASS.
Not delivered: none
Spec drift: none
Next: nic obowiązkowego; drobne pozostałości do posprzątania: nieużywane `GUEST_CART_TTL_MS` i `guestCartCookieOptions` w lib/cart/guest-cookie.ts, nieużywane klucze i18n `layout.header.cart` i `products.detail.addToCart`. Dalej fazy P2 (strona /cart) i P3 (scalanie po logowaniu); link do /cart prowadzi na razie do nieistniejącej strony.

## Tasks

- T1 - Błędy koszyka z polskim tekstem i parametrami w wyniku akcji: done f74b722
- T2 - Odczyt koszyka gościa i zalogowanego z itemCount: done c8f362a
- T3 - Ikona koszyka w headerze z linkiem /cart i badge: done 6a785a0
- T4 - Akcja addToCartAction z cookie gościa i regułą stocku: done f8ae2e8
- T5 - PDP: dodawanie do koszyka z polem ilości i toastami: done 47dd114

## Notes

### T2

- Minor | lib/cart/guest-cookie.ts:9 | Leftover: `GUEST_CART_TTL_MS` and `guestCartCookieOptions(nodeEnv)` (line 12) are used nowhere in the code and no DoD clause of T2 needs them; T2 only reads the cookie via `GUEST_CART_COOKIE`. No effect on behaviour.

### Close

- final review | Minor | i18n/pl/common/layout.json:9 | Key `layout.header.cart` ("Koszyk") has no users left: components/layout/header-cart.tsx now uses `t("layout.header.cartWithCount", { count: itemCount })`, and no other code references `layout.header.cart`.
- final review | Minor | i18n/pl/products/detail.json:10 | Key `products.detail.addToCart` has no users left: app/products/[slug]/page.tsx no longer renders the `t("products.detail.addToCart")` Button, and AddToCartForm reads `t("cart.add.submit")` instead.

## Phases

Wspólne dla faz:

- Reguła stocku przy dodawaniu: ilość w koszyku + dodawana > stan -> odrzucenie całej operacji błędem INSUFFICIENT_STOCK ("Dostępnych jest tylko X szt., w koszyku masz już Y"), koszyk bez zmian.
- Ilość w koszyku > stan (stan spadł): pozycja zostaje bez zmian z ostrzeżeniem "Dostępne tylko X szt.", "+" zablokowany; getCart nie zapisuje do bazy.
- Wariant niedostępny (stan 0 lub Product.isActive = false): pozycja z oznaczeniem "Niedostępny", zmiana ilości zablokowana, tylko usunięcie; nie wlicza się do sumy ani badge'a.
- itemCount = suma sztuk dostępnych pozycji.
- Akcje: ActionResult/toActionResult (lib/actions), walidacja Zod (UUID, ilość całkowita >= 1); teksty błędów w i18n/pl/common/errors.json.
- Zalogowany użytkownik ignoruje cookie gościa przy odczycie i mutacjach.
- Łącznie >= 8 testów integracyjnych w całym tasku.

### P1 - Dodawanie do koszyka (built)

- CartContext z auth() + cookies().
- Cookie \_\_dg_guest_cart: UUID, httpOnly, sameSite=lax, path=/, secure na produkcji; leniwie przy pierwszym dodaniu; rolling 30 dni (cookie i Cart.expiresAt); cookie bez koszyka = pusty koszyk.
- cartService.getCart(ctx) z RSC.
- addToCartAction({variantId, quantity}) + revalidatePath; nieistniejący/nieaktywny -> "Produkt jest niedostępny".
- PDP: wariant startowy, FormNumberInput 1..stan, blokada przy stanie 0, toast sukcesu z linkiem do koszyka, toast błędu.
- Header: link do /cart (ROUTES.CART), badge itemCount, ukryty przy 0, "99+", aria-label "Koszyk, liczba produktów: N".
- Testy integracyjne: gość, zalogowany, brak stocku, walidacja.

### P2 - Strona /cart

- Strona /cart (RSC -> getCart): miniatura, nazwa z atrybutami (link do PDP), cena jednostkowa, ilość, wartość pozycji; suma dostępnych pozycji na Decimal w serwisie; bez przycisku "Do kasy"; pusty koszyk: "Twój koszyk jest pusty" z linkiem do listy produktów.
- Ilość: "-", FormNumberInput, "+"; przyciski od razu wywołują updateCartItemAction; wpisana wartość na blur/Enter; "-" zablokowany przy 1; przycisk "Usuń" (removeFromCartAction); błąd -> pole wraca do poprzedniej ilości + toast.
- updateCartItemAction({itemId, quantity}), removeFromCartAction({itemId}) + revalidatePath('/cart'); itemId spoza bieżącego koszyka -> "Pozycja nie istnieje w koszyku" (business), tak samo jak nieistniejący.
- Oznaczenia "Niedostępny" i ostrzeżenia niskiego stanu wg reguł wspólnych.
- Testy integracyjne + jeden spec Playwright gościa: dodanie z PDP, pozycja na /cart, zmiana ilości, usunięcie, pusty koszyk.

### P3 - Scalanie po logowaniu

- cartService.mergeGuestIntoUser(guestToken, userId) w loginAction (features/auth/actions.ts) po udanym signIn, z await; błąd scalania logowany, nie blokuje logowania; cookie kasowane po udanym scaleniu (odrzucono: Auth.js events.signIn, bo testy integracyjne mockują next-auth).
- Ten sam wariant -> suma ilości przycięta do stanu; nowy wariant -> wstawiany; koszyk gościa usuwany.
- Testy integracyjne scalania przez loginAction (gość dodaje 2 pozycje -> login -> są w koszyku użytkownika).
- Aktualizacja ARCHITECTURE.md §8 (ok. linie 1610-1635, 1701-1708): reguła sumy przyciętej do stanu (zamiast max) i miejsce scalania (loginAction).
