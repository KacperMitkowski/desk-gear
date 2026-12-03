# Koszyk P3: scalanie koszyka gościa po logowaniu

Faza P3 issue #29 "Koszyk: Server Actions, UI, merge na login" (https://github.com/KacperMitkowski/desk-gear/issues/29): pozycje gościa trafiają do koszyka użytkownika przy logowaniu. Fazy P1 (dodawanie) i P2 (strona /cart) są zbudowane.

## Goal

Gość, który dodał produkty do koszyka (koszyk wskazywany przez cookie `__dg_guest_cart`), po zalogowaniu traci je z widoku, bo zalogowany użytkownik ignoruje cookie gościa i widzi tylko koszyk przypisany do swojego konta. Kupujący musi wtedy kompletować koszyk od nowa. Kryterium akceptacji issue: gość dodaje 2 pozycje -> loguje się -> pozycje są w jego koszyku.

## Requirements

- R1: Po udanym logowaniu gościa z cookie `__dg_guest_cart` pozycje jego koszyka gościa są w koszyku użytkownika wg R4-R6, a wynik logowania wraca dopiero po zakończeniu scalania. [CHANGED - was: zalogowany użytkownik widział tylko swój koszyk, pozycje gościa znikały z widoku]
- R2: Scalanie rusza tylko po udanym logowaniu i tylko gdy w żądaniu jest cookie `__dg_guest_cart`. Bez tego cookie logowanie nie zmienia żadnego koszyka ani cookie i działa jak dziś.
- R3: Id użytkownika do scalania pochodzi z konta o e-mailu podanym w formularzu logowania, bez względu na wielkość liter (D2). Gdy takiego konta nie ma mimo udanego logowania, jest to błąd scalania wg R10 (D12).
- R4: Użytkownik nie ma koszyka: koszyk gościa staje się jego koszykiem - z tymi samymi pozycjami, bez powiązania z cookie gościa i bez daty wygaśnięcia (D3). Ilości pozycji dostępnych (stan > 0 i produkt aktywny) większe niż stan są przycinane do stanu.
- R5: Użytkownik ma koszyk: dla każdej pozycji gościa
  - wariant obecny w koszyku użytkownika -> ilość = suma obu ilości przycięta do stanu (D4);
  - wariant nieobecny w koszyku użytkownika -> wstawiany z ilością gościa przyciętą do stanu;
  - następnie koszyk gościa jest usuwany wraz z pozycjami.
- R6: Warianty niedostępne (stan 0 albo produkt nieaktywny) przy scalaniu: ilości są sumowane bez przycinania (D5), a pozycja widnieje na /cart jako "Niedostępny" do usunięcia przez użytkownika.
- R7: Scalanie jest atomowe: błąd w trakcie zostawia koszyk gościa i koszyk użytkownika bez zmian.
- R8: Koszyk gościa z datą wygaśnięcia w przeszłości (nieposprzątany) jest scalany tak samo jak ważny (D6).
- R9: Cookie `__dg_guest_cart` jest kasowane po udanym scaleniu oraz gdy wskazuje koszyk, który nie istnieje (D7).
- R10: Błąd scalania (także błąd pobrania id użytkownika i brak konta wg R3) nie blokuje logowania: jest logowany komunikatem `[cart-merge] Nie udało się scalić koszyka gościa` wraz z błędem, cookie gościa zostaje (kolejne logowanie spróbuje ponownie), a logowanie zwraca sukces z adresem przekierowania jak bez błędu (D8).
- R11: Użytkownik nie dostaje komunikatu o scaleniu (D9); badge koszyka w headerze i /cart pokazują scalony koszyk po istniejącym przekierowaniu i odświeżeniu po logowaniu.
- R12: Błędne dane logowania i błędy walidacji formularza działają jak dziś: nie uruchamiają scalania, a cookie gościa zostaje.
- R13: Dokument architektury projektu opisuje scalanie zgodnie z tą zmianą w czterech miejscach (D10):
  - §7.7: przykład i uzasadnienie - scalanie w akcji logowania, bo testy integracyjne mockują next-auth; błąd łapany i logowany, nie blokuje logowania;
  - §8.4: reguła sumy przyciętej do stanu, warianty niedostępne bez przycinania, przejęcie koszyka gościa, gdy użytkownik nie ma koszyka;
  - E8.9: miejsce wywołania - akcja logowania;
  - konsekwencja ADR-001: miejsce scalania.

## Out of scope

- Sprzątanie wygasłych koszyków gościa.
- Wylogowanie - bez zmian (założenie).
- Rejestracja - nie loguje automatycznie, więc scalanie dotyczy tylko logowania (założenie).
- Wspólny moduł logowania błędów.

## Must not change

- Logowanie bez cookie gościa - zachowanie i wynik jak dziś; istniejące testy integracyjne logowania (bez bazy, z mockowanym logowaniem next-auth) dalej przechodzą.
- Mapowanie błędnych danych logowania na błąd `INVALID_CREDENTIALS` (typ "auth") i przepuszczanie pozostałych błędów (typ "server").

## Decisions

- D1: Scalanie wywołuje akcja logowania po udanym zalogowaniu, przez serwis koszyka (`cartService.mergeGuestIntoUser(guestToken, userId)`); odrzucono: zdarzenie `signIn` Auth.js, bo testy integracyjne mockują next-auth i nie da się go przetestować przez akcję.
- D2: Id użytkownika pobierane z bazy po e-mailu z formularza nową funkcją serwisu auth (logowanie Auth.js bez przekierowania nie zwraca id, a sesja nie jest widoczna w tym samym żądaniu); odrzucono: zmianę przepływu, by weryfikacja danych logowania zwracała id.
- D3: Przejęcie koszyka gościa jednym zapisem zmieniającym właściciela z gościa na użytkownika i zerującym datę wygaśnięcia (koszyk musi mieć dokładnie jednego właściciela, więc oba pola zmieniają się razem); odrzucono: nowy koszyk, kopiowanie pozycji i usunięcie koszyka gościa.
- D4: Ten sam wariant -> suma ilości przycięta do stanu, zastępując regułę max z dokumentu architektury; odrzucono (w P1): max oraz "wygrywa koszyk gościa".
- D5: Warianty niedostępne sumowane bez przycinania, bo przycięcie do 0 złamałoby wymóg ilości > 0; odrzucono: pomijanie niedostępnych pozycji gościa.
- D6: Wygasły koszyk gościa scalany normalnie; odrzucono: usunięcie go bez scalania.
- D7: Cookie kasowane także, gdy nie ma koszyka do scalenia, nowym helperem `clearGuestCartCookie()` obok istniejących helperów cookie gościa (dziś projekt nie kasuje żadnych cookies); odrzucono: kasowanie tylko po faktycznym scaleniu.
- D8: Błąd scalania logowany przez `console.error` wg wzorca z serwisu resetu hasła, cookie zostaje; odrzucono: nowy moduł loggera oraz kasowanie cookie mimo błędu.
- D9: Brak komunikatu o scaleniu; odrzucono: toast "Dodaliśmy produkty z Twojego koszyka gościa".
- D10: Aktualizacja dokumentu architektury w czterech miejscach (R13); odrzucono: tylko §8.4 i §7.7.
- D11: Testy scalania w nowym pliku testów integracyjnych; odrzucono: dopisanie przypadków do istniejących testów logowania.
- D12: Brak konta o e-mailu z formularza po udanym logowaniu traktowany jak błąd scalania (R10); odrzucono: ciche pominięcie scalania bez logowania błędu.

## Constraints

- Całe scalanie (R4 albo R5) w jednej transakcji z blokadą wiersza koszyka użytkownika, jak przy istniejących mutacjach koszyka.
- Koszyk ma dokładnie jednego właściciela (użytkownik albo gość); ilość pozycji > 0.

## Tests

Warstwa integracyjna: akcja logowania wywoływana z mockowanym logowaniem next-auth (z klasą `AuthError`), prawdziwym użytkownikiem w bazie (hasło hashowane bcryptjs) i mockowanymi cookies żądania obsługującymi także kasowanie, wg wzorców istniejących testów integracyjnych logowania, resetu hasła i dodawania do koszyka. Przypadki pokrywają R1 (gość z 2 pozycjami bez koszyka użytkownika), R5 (ten sam wariant w obu koszykach), R6, R2 (brak cookie), R9 (cookie bez koszyka) i R10. Testy integracyjne biegną sekwencyjnie i sprzątają własne wiersze.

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
