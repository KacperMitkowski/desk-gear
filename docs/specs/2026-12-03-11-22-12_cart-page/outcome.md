# Outcome: Koszyk P2: strona /cart z edycją ilości i usuwaniem, naprawa FormNumberInput

Issue: #29

## Summary

Delivered: strona /cart dla gościa i zalogowanego z pozycjami, atrybutami wariantu, sumą dostępnych pozycji i pustym koszykiem (R1-R8, R25, R26, R30); zmiana ilości przyciskami i polem oraz usuwanie pozycji z blokadą w trakcie akcji, ostrzeżeniami i oznaczeniem "Niedostępny" (R9-R15, R20, R23); updateCartItemAction i removeFromCartAction z walidacją, błędami stanu i "Pozycja nie istnieje w koszyku" oraz przedłużaniem ważności koszyka gościa (R16-R19, R21, R22, R24); naprawiony FormNumberInput i test PDP bez obejścia (R27, R28); usunięte nieużywane klucze tłumaczeń (R29); flow PDP -> /cart e2e, testy zielone (R31).
Not delivered: none
Spec drift: none
Next: nothing

## Tasks

- T1 - Napraw wpisywanie w FormNumberInput po wyczyszczeniu pola: done c42e4b0
- T2 - Usuń nieużywane klucze tłumaczeń koszyka z headera i PDP: done b2dfb5f
- T3 - Rozszerz odczyt koszyka o dane strony /cart i sumę: done aea1176
- T4 - Dodaj updateCartItemAction ustawiającą ilość pozycji: done 93f2e94
- T5 - Dodaj removeFromCartAction usuwającą pozycję: done 147abb3
- T6 - Pokaż koszyk na stronie /cart: done 928b4b9
- T7 - Zmieniaj ilość pozycji na /cart przyciskami i polem: done 367f9ce
- T8 - Usuwaj pozycje z /cart i sprawdź flow PDP do koszyka e2e: done 513aad7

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

### P3 - Scalanie po logowaniu

- cartService.mergeGuestIntoUser(guestToken, userId) w loginAction (features/auth/actions.ts) po udanym signIn, z await; błąd scalania logowany, nie blokuje logowania; cookie kasowane po udanym scaleniu (odrzucono: Auth.js events.signIn, bo testy integracyjne mockują next-auth).
- Ten sam wariant -> suma ilości przycięta do stanu; nowy wariant -> wstawiany; koszyk gościa usuwany.
- Testy integracyjne scalania przez loginAction (gość dodaje 2 pozycje -> login -> są w koszyku użytkownika).
- Aktualizacja ARCHITECTURE.md §8 (ok. linie 1610-1635, 1701-1708): reguła sumy przyciętej do stanu (zamiast max) i miejsce scalania (loginAction).
