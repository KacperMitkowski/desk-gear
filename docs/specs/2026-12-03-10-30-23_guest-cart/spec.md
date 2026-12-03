# Koszyk P1 - dodawanie do koszyka (issue #29)

Pierwsza faza issue #29 "Koszyk: Server Actions, UI, merge na login" (https://github.com/KacperMitkowski/desk-gear/issues/29): dodawanie produktu do koszyka z PDP i licznik koszyka w headerze.

## Goal

Gość i zalogowany klient sklepu desk-gear nie mogą dziś dodać produktu do koszyka: przycisk "Dodaj do koszyka" na stronie produktu (PDP) nic nie robi, a ikona koszyka w headerze nigdzie nie prowadzi i nie pokazuje liczby produktów. Bez koszyka sklep nie ma ścieżki do zakupu, więc to pierwszy krok do niej.

## Requirements

- R1: Kontekst koszyka (CartContext) powstaje po stronie serwera z sesji (userId) i cookie `__dg_guest_cart`; koszyk zalogowanego to koszyk po userId, koszyk gościa to koszyk wskazany przez cookie (D1).
- R2: Zalogowany użytkownik ignoruje cookie gościa przy odczycie i przy dodawaniu do koszyka (D2).
- R3: Cookie gościa powstaje dopiero przy pierwszym udanym dodaniu do koszyka; samo wejście na stronę go nie tworzy. Atrybuty cookie: Contracts.
- R4: Każda mutacja koszyka gościa przedłuża cookie i datę wygaśnięcia koszyka do 30 dni od chwili mutacji (D3).
- R5: Cookie wskazujące nieistniejący koszyk (np. usunięty) daje przy odczycie pusty koszyk; dodanie do koszyka tworzy wtedy nowy koszyk gościa.
- R6: Koszyk zalogowanego powstaje przy jego pierwszym dodaniu do koszyka (D9).
- R7: Odczyt koszyka (getCart) wywołują bezpośrednio komponenty serwerowe (strony, header), nie Server Action; odczyt nie zapisuje nic do bazy.
- R8: Odczyt zwraca co najmniej itemCount = suma sztuk dostępnych pozycji (pozycje 2x A i 1x B -> 3) (D4).
- R9: Pozycja niedostępna to wariant ze stanem 0 albo wariant produktu nieaktywnego; nie wlicza się do itemCount ani do sumy (D5).
- R10: Akcja addToCartAction przyjmuje variantId i ilość, wykonuje kolejno: kontekst/auth, walidację, logikę serwisu, odświeżenie ścieżki (revalidatePath), i zwraca wynik w istniejącym kształcie ActionResult (Contracts).
- R11: variantId niebędący UUID albo ilość niebędąca liczbą całkowitą >= 1 daje wynik typu "validation".
- R12: Jeżeli ilość wariantu już w koszyku + dodawana ilość > stan wariantu, cała operacja jest odrzucana błędem INSUFFICIENT_STOCK z komunikatem "Dostępnych jest tylko X szt., w koszyku masz już Y" (X = stan, Y = ilość w koszyku), a koszyk zostaje bez zmian (D6). Wariant ze stanem 0 nie może więc zostać dodany.
- R13: Dodanie wariantu, który już jest w koszyku, zwiększa ilość istniejącej pozycji; na wariant przypada jedna pozycja.
- R14: Dodanie nieistniejącego wariantu albo wariantu produktu nieaktywnego zwraca błąd biznesowy z komunikatem "Produkt jest niedostępny" (D7).
- R15: Komunikat błędu INSUFFICIENT_STOCK jest dostępny w polskich tekstach błędów (dziś go brak); wszystkie teksty UI są po polsku i przechodzą przez tłumaczenie z parametrami.
- R16: PDP: "Dodaj do koszyka" dodaje wariant startowy produktu (D8).
- R17: PDP: obok przycisku jest pole ilości (FormNumberInput), domyślnie 1, przyjmujące liczbę całkowitą od 1 do stanu wariantu (D10).
- R18: PDP: przy stanie wariantu 0 pole ilości i przycisk "Dodaj do koszyka" są zablokowane.
- R19: PDP po udanym dodaniu: użytkownik zostaje na stronie, pojawia się toast "Dodano do koszyka" z linkiem "Przejdź do koszyka" do /cart, a badge w headerze się odświeża (D11).
- R20: PDP przy błędzie akcji: toast z treścią błędu (np. tekst z R12 albo "Produkt jest niedostępny"), obsługa zgodna ze wzorcem formularza logowania (rozróżnienie po typie błędu, toast błędu z przetłumaczonym komunikatem).
- R21: Header: ikona koszyka prowadzi do /cart przez nową stałą trasy ROUTES.CART. [CHANGED - was: link do "#"]
- R22: Header: badge pokazuje itemCount (R8) odczytany w komponencie serwerowym; przy 0 jest ukryty, powyżej 99 pokazuje "99+" (D12).
- R23: Header: link koszyka ma aria-label "Koszyk, liczba produktów: N".

## Out of scope

- Strona /cart, zmiana ilości i usuwanie pozycji (faza P2) oraz scalanie koszyka gościa po logowaniu (faza P3) - patrz Phases. W P1 link z R19 i R21 może prowadzić do jeszcze nieistniejącej strony.
- Wybór wariantu na PDP (variant picker) - należy do #28 P2; później przekaże tylko wybrane variantId do R16.
- Sprzątanie wygasłych koszyków.
- Spec Playwright (należy do P2).

## Must not change

- Istniejący test PDP sprawdzający zablokowany przycisk "Dodaj do koszyka" przy stanie 0 nadal przechodzi.
- Ikona koszyka w headerze nadal jest ukryta na /login i /register.

## Decisions

- D1: Koszyk zawsze w bazie danych - gościa po cookie, zalogowanego po userId (ADR-003 w ARCHITECTURE.md).
- D2: Zalogowany ignoruje cookie gościa (R2); decyzja użytkownika.
- D3: Rolling TTL 30 dni od każdej mutacji; odrzucono: stałe 30 dni od utworzenia bez przedłużania. Decyzja użytkownika.
- D4: itemCount jako suma sztuk; odrzucono: liczba różnych pozycji. Decyzja użytkownika.
- D5: Pozycje niedostępne poza itemCount i sumą; odrzucono: wliczanie ich z ostrzeżeniem. Decyzja użytkownika.
- D6: Przekroczenie stanu odrzuca całą operację; odrzucono: dodanie tyle, ile się da, z komunikatem o przycięciu. Decyzja użytkownika.
- D7: Nieistniejący i nieaktywny wariant dają ten sam komunikat "Produkt jest niedostępny"; decyzja użytkownika.
- D8: PDP dodaje wariant startowy; odrzucono: robienie variant pickera w tym tasku oraz najpierw dokończenie #28 P2. Decyzja użytkownika.
- D9: Leniwe tworzenie koszyka zalogowanego (R6) - założenie, bez rozważanej alternatywy. [agent]
- D10: Pole ilości na PDP; odrzucono: przycisk zawsze dodający 1 szt. bez pola. Decyzja użytkownika.
- D11: Po dodaniu użytkownik zostaje na PDP z toastem; odrzucono: przekierowanie na /cart. Decyzja użytkownika.
- D12: Badge ukryty przy 0; odrzucono: widoczne "0". Decyzja użytkownika.
- D13: Cookie z flagą secure tylko na produkcji; odrzucono: brak flagi secure (ARCHITECTURE.md jej nie określa). Decyzja użytkownika.
- D14: Mutacje koszyka w transakcji Prisma - założenie. [agent]
- D15: Teksty koszyka w nowym namespace i18n `cart`, rejestrowanym razem z pozostałymi namespace'ami - założenie. [agent]
- D16: Akcje koszyka w module koszyka w plikach `*.action.ts`, zgodnie z ARCHITECTURE.md - założenie. [agent]

## Contracts

Cookie gościa (D13):

```
nazwa:    __dg_guest_cart
wartość:  losowy UUID (crypto.randomUUID())
httpOnly: true
sameSite: lax
path:     /
secure:   tylko gdy NODE_ENV === "production"
maxAge:   30 dni, przedłużane przy każdej mutacji (R4)
```

Server Action:

```
addToCartAction({ variantId: string /* UUID */, quantity: number /* int >= 1 */ })
  -> ActionResult<T>   // istniejący kształt i toActionResult:
                       // ZodError -> "validation", AppError -> "business", inne -> "server"
```

## Constraints

- Dane: istniejący model - Cart (userId? unique, guestToken? unique, expiresAt?, updatedAt; CHECK cart_exactly_one_owner: dokładnie jedno z user_id, guest_token niepuste), CartItem (unikalne cartId + variantId, CHECK quantity > 0, FK do wariantu ON DELETE RESTRICT), ProductVariant (stockQuantity Int, priceGross Decimal(10,2), bez flagi aktywności; aktywność tylko na Product.isActive).
- Błąd stanu korzysta z istniejącego kodu INSUFFICIENT_STOCK i fabryki AppErrors.insufficientStock(available, requested).
- Architektura Action -> Service -> Repository -> Prisma (ADR-004); serwisy to eksportowane funkcje; repozytoria mapują Decimal na Money (toMoney).
- Pole ilości FormNumberInput wymaga react-hook-form FormProvider.

## Tests

Warstwa integracyjna (Vitest, projekt "integration", realna baza z DATABASE_URL i seedem, każdy test sprząta własne wiersze, auth i next-auth mockowane jak w istniejącym teście integracyjnym resetu hasła); szew: addToCartAction i odczyt koszyka. Pokrycie P1: koszyk gościa (R3, R5, R7, R8), koszyk zalogowanego (R2, R6), brak stocku (R12), walidacja (R11), produkt niedostępny (R14). Cały task #29 ma łącznie >= 8 testów integracyjnych. Kryterium ukończenia całego taska: testy zielone i flow PDP -> dodaj do koszyka -> /cart działa end-to-end.

## Phases

Wspólne dla faz:

- Reguła stocku przy dodawaniu: ilość w koszyku + dodawana > stan -> odrzucenie całej operacji błędem INSUFFICIENT_STOCK ("Dostępnych jest tylko X szt., w koszyku masz już Y"), koszyk bez zmian.
- Ilość w koszyku > stan (stan spadł): pozycja zostaje bez zmian z ostrzeżeniem "Dostępne tylko X szt.", "+" zablokowany; getCart nie zapisuje do bazy.
- Wariant niedostępny (stan 0 lub Product.isActive = false): pozycja z oznaczeniem "Niedostępny", zmiana ilości zablokowana, tylko usunięcie; nie wlicza się do sumy ani badge'a.
- itemCount = suma sztuk dostępnych pozycji.
- Akcje: ActionResult/toActionResult (lib/actions), walidacja Zod (UUID, ilość całkowita >= 1); teksty błędów w i18n/pl/common/errors.json.
- Zalogowany użytkownik ignoruje cookie gościa przy odczycie i mutacjach.
- Łącznie >= 8 testów integracyjnych w całym tasku.

### P1 - Dodawanie do koszyka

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
