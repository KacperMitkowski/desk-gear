# Outcome: Koszyk P3: scalanie koszyka gościa po logowaniu

Issue: #29

## Tasks

- T1 - Przejmij koszyk gościa przy logowaniu użytkownika bez koszyka: done a67f53c
- T2 - Scalaj koszyk gościa z istniejącym koszykiem użytkownika: done f491921
- T3 - Kasuj cookie gościa wskazujące nieistniejący koszyk: done 875c5ef
- T4 - Nie blokuj logowania przy błędzie scalania koszyka: done 5eb143c
- T5 - Opisz scalanie koszyka w dokumencie architektury: done b73bdac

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
