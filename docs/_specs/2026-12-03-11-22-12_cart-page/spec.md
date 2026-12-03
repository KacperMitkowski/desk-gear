# Koszyk P2: strona /cart

Strona koszyka z edycją ilości i usuwaniem pozycji, naprawa FormNumberInput (issue #29, faza P2).

## Goal

Klient sklepu, gość i zalogowany, nie ma dziś gdzie zobaczyć ani edytować swojego koszyka: link w headerze i toast "Przejdź do koszyka" po dodaniu produktu prowadzą do nieistniejącej strony /cart (404). Bez tej strony dodawanie do koszyka z fazy P1 jest ślepą uliczką. Przy okazji pole ilości FormNumberInput psuje wpisywanie wartości po wyczyszczeniu pola, a strona koszyka ma z niego korzystać.

## Requirements

- R1: Strona /cart jest dostępna bez logowania, dla gościa i dla zalogowanego, i pokazuje bieżący koszyk odczytany po stronie serwera bezpośrednio (nie przez Server Action); odczyt koszyka nic nie zapisuje do bazy.
- R2: Pozycje są wyświetlane w kolejności dodania do koszyka.
- R3: Każda pozycja pokazuje: miniaturę głównego zdjęcia produktu (zdjęcia należą do produktu, nie wariantu), nazwę produktu jako link do PDP /products/<slug>, atrybuty wariantu pod nazwą (R4), cenę jednostkową, kontrolki ilości (R9), wartość pozycji (R5) i przycisk "Usuń".
  - Gdy produkt nie ma głównego zdjęcia, w miejscu miniatury jest placeholder zdjęcia (D11).
- R4: Atrybuty wariantu są pokazane jako "Etykieta: wartość" rozdzielone " · " (np. "Kolor: czarny · Przekątna: 27"), z polskimi etykietami kluczy; wartości logiczne jako "Tak"/"Nie"; klucze nieobecne w danym wariancie (np. monitor i dysk nie mają koloru) są pominięte.
- R5: Wartość pozycji = cena jednostkowa × ilość w koszyku, widoczna przy każdej pozycji; przy pozycji "Niedostępny" (R11) jest wyszarzona.
- R6: Pod listą jest suma "Razem: X zł" sformatowana jak pozostałe kwoty w sklepie; suma obejmuje wyłącznie pozycje dostępne, każdą pełną ilością z koszyka, także gdy ilość przekracza stan (R12).
- R7: Strona nie ma przycisku "Do kasy".
- R8: Pusty koszyk (brak cookie, cookie bez koszyka, brak koszyka, koszyk bez pozycji) pokazuje komunikat "Twój koszyk jest pusty" z linkiem do listy produktów /products.
- R9: Kontrolki ilości pozycji to "−", pole liczbowe i "+". "−" i "+" od razu zmieniają ilość o −1/+1 przez updateCartItemAction. Wartość wpisana w pole jest zatwierdzana przez blur albo Enter.
- R10: "−" jest zablokowany przy ilości 1; "+" jest zablokowany, gdy ilość >= stan wariantu.
- R11: Pozycja niedostępna (stan 0 lub produkt nieaktywny) ma oznaczenie "Niedostępny", zablokowane kontrolki ilości i dostępny tylko przycisk "Usuń".
- R12: Pozycja z ilością w koszyku większą niż stan (stan > 0) pokazuje ostrzeżenie "Dostępne tylko X szt." (X = stan); "+" jest zablokowany, można zmniejszać "−" albo wpisać wartość od 1 do stanu.
- R13: Pole ilości puste po blur/Enter wraca do poprzedniej ilości bez wywołania akcji.
- R14: W trakcie akcji na pozycji jej "−", pole ilości, "+" i "Usuń" są zablokowane; po odpowiedzi strona przerysowuje się z danymi z serwera (D9). Udana zmiana ilości nie pokazuje toastu.
- R15: Błąd akcji na pozycji: pole ilości wraca do poprzedniej ilości i pojawia się toast z przetłumaczonym komunikatem błędu, obsługiwanym według typu błędu tak jak w formularzu logowania i formularzu dodawania do koszyka na PDP.
- R16: updateCartItemAction ustawia ilość pozycji wprost (nie dodaje do bieżącej).
- R17: updateCartItemAction z ilością większą niż stan wariantu zwraca błąd "Dostępnych jest tylko X szt." (X = stan); pozycja bez zmian (D6).
- R18: updateCartItemAction dla pozycji niedostępnej (R11) zwraca błąd "Produkt jest niedostępny" (istniejący kod PRODUCT_UNAVAILABLE); pozycja bez zmian (D7).
- R19: removeFromCartAction usuwa pozycję zawsze, także pozycję niedostępną (R11).
- R20: "Usuń" od razu wywołuje removeFromCartAction, bez potwierdzenia; w trakcie przycisk pokazuje stan ładowania; po sukcesie pojawia się toast "Usunięto z koszyka" (D8).
- R21: Obie akcje walidują wejście: itemId to UUID, a w updateCartItemAction quantity to liczba całkowita >= 1; naruszenie zwraca wynik typu "validation" bez zapisu.
- R22: itemId nieistniejący albo spoza koszyka bieżącego użytkownika/gościa (także gdy bieżący kontekst nie ma koszyka) daje w obu akcjach ten sam błąd typu "business" "Pozycja nie istnieje w koszyku" z nowym kodem błędu.
- R23: Po udanej mutacji odświeżają się zarówno /cart, jak i badge koszyka w headerze (D10).
- R24: Każda mutacja koszyka gościa (zmiana ilości, usunięcie) przedłuża Cart.expiresAt i cookie \_\_dg_guest_cart do 30 dni od chwili mutacji; zalogowany użytkownik ignoruje cookie gościa.
- R25: Tytuł strony to "Koszyk | DeskGear".
- R26: Nieoczekiwany błąd strony /cart pokazuje komunikat błędu nieoczekiwanego z przyciskiem "Spróbuj ponownie", który ponawia renderowanie, tak jak na stronie listy produktów; strona nie ma osobnego widoku ładowania (D12).
- R27: W FormNumberInput wyczyszczone pole zostaje puste podczas pisania, a wpisanie 5 po wyczyszczeniu daje "5", także gdy formularz ma wartość domyślną (np. { quantity: 1 }).
- R28: Test formularza PDP wpisuje ilość przez wyczyszczenie pola i wpisanie wartości, bez dzisiejszego obejścia (wpisywania na zaznaczeniu). [CHANGED - was: helper replaceQuantity wpisujący na zaznaczeniu]
- R29: Nieużywane klucze tłumaczeń layout.header.cart i products.detail.addToCart są usunięte. [REMOVES - reason: nieużywane, decyzja użytkownika]
- R30: Wszystkie teksty strony koszyka i błędów są po polsku, teksty strony w namespace cart, teksty błędów we wspólnym pliku błędów.
- R31: Kryterium ukończenia: wszystkie testy zielone, a flow PDP -> dodaj do koszyka -> /cart działa end-to-end.

## Out of scope

- Fazy P1 (zbudowana) i P3 z sekcji Phases.
- Checkout.
- Zmiany seeda danych (D13).

## Must not change

- Header z badge'em liczby sztuk działa jak w P1 (jedyny dotychczasowy konsument odczytu koszyka, korzysta tylko z itemCount).
- itemCount = suma sztuk dostępnych pozycji.
- Formularz dodawania do koszyka na PDP działa jak w P1.
- Dodawanie do koszyka (addToCartAction) działa jak w P1.

## Decisions

- D1: Atrybuty wariantu zamiast SKU pod nazwą produktu (R4); odrzucono pokazywanie SKU.
- D2: Pozycja z ilością ponad stan wlicza się do sumy pełną ilością z koszyka (R6); odrzucono wliczanie tylko ilości równej stanowi.
- D3: Brak przycisku "Do kasy" (R7), bo checkout jest poza zakresem; decyzja z P1.
- D4: Naprawa FormNumberInput (R27); odrzucono pozostawienie komponentu i użycie zwykłego pola na /cart.
- D5: Usunięcie nieużywanych kluczy tłumaczeń (R29).
- D6: Ilość ponad stan jest odrzucana błędem (R17); odrzucono przycięcie do stanu z komunikatem.
- D7: Serwer sprawdza dostępność przy zmianie ilości (R18); odrzucono brak sprawdzenia na serwerze.
- D8: Usunięcie bez potwierdzenia (R20); odrzucono dialog potwierdzenia.
- D9: Brak aktualizacji optymistycznej (R14); odrzucono useOptimistic.
- D10: Po mutacji odświeżany jest cały layout od "/" (R23); odrzucono odświeżanie tylko /cart, bo badge w headerze zostałby nieaktualny.
- D11: Brak zdjęcia produktu -> istniejący placeholder zdjęcia produktu (R3). [agent]
- D12: Bez widoku ładowania /cart (R26); odrzucono widok ładowania ze skeletonem.
- D13: Test e2e szuka na liście produktów produktu nadającego się do testu zamiast korzystać ze stałego produktu (Tests); odrzucono stały produkt testowy w seedzie.
- D14: Usunięcie pozycji w jednej transakcji z odświeżeniem koszyka (blokadą wiersza koszyka), jak przy dodawaniu. [agent]

## Contracts

Server Actions, wynik jako ActionResult (jak addToCartAction):

```ts
updateCartItemAction({ itemId: string /* UUID */, quantity: number /* int >= 1 */ })
removeFromCartAction({ itemId: string /* UUID */ })
```

Błędy: "validation" (R21); "business" z istniejącymi kodami PRODUCT_UNAVAILABLE (R18) i błędem stanu (R17) oraz nowym kodem dla "Pozycja nie istnieje w koszyku" (R22).

Odczyt koszyka (getCart) zwraca dodatkowo dla każdej pozycji: slug produktu, główne zdjęcie produktu (path i alt), atrybuty wariantu, wartość pozycji (Money); dla koszyka: sumę (Money) według R6. Dotychczasowe pola zostają (Must not change).

## Constraints

- Arytmetyka kwot (wartość pozycji, suma) na Prisma.Decimal w serwisie; na zewnątrz serwisu kwoty jako Money.
- Atrybuty wariantu odczytywane przez istniejący schemat atrybutów wariantu (unia po typie kategorii).
- Kolejność w obu akcjach: kontekst -> walidacja Zod -> serwis (mutacja w transakcji Prisma) -> odświeżenie (R23) -> ActionResult, jak w addToCartAction.

## Tests

- Integracyjne (Vitest, realna baza, mockowane auth/next-auth/next/headers/next/cache jak w testach dodawania do koszyka) na poziomie akcji i odczytu koszyka: R6, R16-R19, R21, R22, R24 oraz nowe pola odczytu z Contracts.
- Komponentowy FormNumberInput z wartością domyślną różną od undefined (R27); dzisiejsze testy używają undefined i nie łapią błędu.
- Jeden spec Playwright gościa (chromium): otwiera /products i przechodzi po kartach produktów aż trafi na PDP z aktywnym "Dodaj do koszyka" i stanem >= 2 (atrybut max pola ilości >= 2); dodaje 1 szt.; na /cart widzi pozycję; "+" (ilość 2), "−" (ilość 1), "Usuń"; widzi "Twój koszyk jest pusty". Brak zdjęcia nie wpływa na test; seed bez zmian (stały seed, stan 0-50, zdjęcia nie gwarantowane).

## Root cause

FormNumberInput przy wyczyszczeniu pola zapisuje undefined i renderuje wartość jako pusty tekst tylko gdy jest undefined, a useController z react-hook-form 7.77.0 przy wartości undefined zwraca wartość domyślną formularza; przy wartości domyślnej 1 wyczyszczone pole znów pokazuje "1", więc skasowanie cyfry i wpisanie 5 daje "15".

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
