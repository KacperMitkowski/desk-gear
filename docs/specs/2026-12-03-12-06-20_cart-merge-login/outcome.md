# Outcome: Koszyk P3: scalanie koszyka gościa po logowaniu

Issue: #29

## Summary

Delivered: po udanym logowaniu z cookie `__dg_guest_cart` pozycje koszyka gościa trafiają do koszyka użytkownika, a logowanie wraca po zakończeniu scalania (R1, R2, R3). Użytkownik bez koszyka przejmuje koszyk gościa (R4, T1). Użytkownik z koszykiem dostaje sumę ilości przyciętą do stanu, nowe warianty są wstawiane, koszyk gościa jest usuwany, a warianty niedostępne są sumowane bez przycinania (R5, R6, R7, T2). Wygasły koszyk gościa jest scalany jak ważny (R8). Cookie jest kasowane po scaleniu i gdy wskazuje nieistniejący koszyk (R9, T3). Błąd scalania jest logowany i nie blokuje logowania, a cookie zostaje (R10, T4). Błędne dane i błędy walidacji nie uruchamiają scalania (R12). Brak komunikatu o scaleniu (R11). ARCHITECTURE.md jest zaktualizowany w czterech miejscach (R13, T5). Wszystkie 5 zadań jest done, testy PASS.
Not delivered: none
Spec drift: none
Next: do poprawienia jest jedno uwaga Minor z końcowego przeglądu. Szkic w ARCHITECTURE.md §7.7 (linia ok. 1623) wywołuje nieistniejące `findUserIdByEmail(email)` ze sprawdzeniem `if (!userId) throw`, a kod ma `getUserIdByEmail` (features/auth/services/get-user-id-by-email.service.ts), które samo rzuca błąd. Szkic wywołuje też `clearGuestCartCookie()` bez `await`, choć helper jest asynchroniczny.

## Tasks

- T1 - Przejmij koszyk gościa przy logowaniu użytkownika bez koszyka: done a67f53c
- T2 - Scalaj koszyk gościa z istniejącym koszykiem użytkownika: done f491921
- T3 - Kasuj cookie gościa wskazujące nieistniejący koszyk: done 875c5ef
- T4 - Nie blokuj logowania przy błędzie scalania koszyka: done 5eb143c
- T5 - Opisz scalanie koszyka w dokumencie architektury: done b73bdac

## Notes

### Close

- final review | Minor | ARCHITECTURE.md:1623 | The §7.7 sketch calls `findUserIdByEmail(email)` returning a nullable id and checks `if (!userId) throw`, but the build added `getUserIdByEmail` (features/auth/services/get-user-id-by-email.service.ts:6), which throws itself when no account exists; the sketch names a function that does not exist. It also calls `clearGuestCartCookie()` without `await`, while the real helper is async (lib/cart/guest-cookie.ts:31).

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

### P2 - Strona /cart (built)

- Strona /cart (RSC -> getCart): miniatura, nazwa z atrybutami (link do PDP), cena jednostkowa, ilość, wartość pozycji; suma dostępnych pozycji na Decimal w serwisie; bez przycisku "Do kasy"; pusty koszyk: "Twój koszyk jest pusty" z linkiem do listy produktów.
- Ilość: "-", FormNumberInput, "+"; przyciski od razu wywołują updateCartItemAction; wpisana wartość na blur/Enter; "-" zablokowany przy 1; przycisk "Usuń" (removeFromCartAction); błąd -> pole wraca do poprzedniej ilości + toast.
- updateCartItemAction({itemId, quantity}), removeFromCartAction({itemId}) + revalidatePath('/cart'); itemId spoza bieżącego koszyka -> "Pozycja nie istnieje w koszyku" (business), tak samo jak nieistniejący.
- Oznaczenia "Niedostępny" i ostrzeżenia niskiego stanu wg reguł wspólnych.
- Testy integracyjne + jeden spec Playwright gościa: dodanie z PDP, pozycja na /cart, zmiana ilości, usunięcie, pusty koszyk.

### P3 - Scalanie po logowaniu (built)

- cartService.mergeGuestIntoUser(guestToken, userId) w loginAction (features/auth/actions.ts) po udanym signIn, z await; błąd scalania logowany, nie blokuje logowania; cookie kasowane po udanym scaleniu (odrzucono: Auth.js events.signIn, bo testy integracyjne mockują next-auth).
- Ten sam wariant -> suma ilości przycięta do stanu; nowy wariant -> wstawiany; koszyk gościa usuwany.
- Testy integracyjne scalania przez loginAction (gość dodaje 2 pozycje -> login -> są w koszyku użytkownika).
- Aktualizacja ARCHITECTURE.md §8 (ok. linie 1610-1635, 1701-1708): reguła sumy przyciętej do stanu (zamiast max) i miejsce scalania (loginAction).
