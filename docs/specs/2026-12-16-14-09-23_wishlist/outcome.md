# Outcome: Lista życzeń klienta: serce na PLP i PDP

Issue: #78

## Summary

Delivered: zalogowany klient (także admin) odkłada produkt na listę życzeń sercem `Heart` na karcie PLP (prawy górny róg obrazka, obok linku karty) i na PDP obok „Dodaj do koszyka” (R1, R1.1, R1.2); klik od razu zmienia stan serca, błąd cofa stan i pokazuje toast, sukces bez toastu (R2, R3); `aria-label` „Dodaj do listy życzeń” / „Usuń z listy życzeń” (R4); powtórne dodanie i usunięcie nieobecnego to sukces (R5, R6); dodanie produktu wyłączonego, bez wariantów lub nieistniejącego daje „Ten produkt jest niedostępny” (R7, R7.1-R7.3); usunięcie działa zawsze (R8, R8.1, R8.2); niezalogowany trafia na `/login?callbackUrl=...` bez automatycznego dodania (R9, R9.1, R9.2); admin ma listę jak każdy zalogowany (R10); model `WishlistItem` z migracją `add_wishlist` i kaskadą przy usunięciu użytkownika i produktu (R11, R11.1, R11.2).
Not delivered: none (faza P2, strona `/account/wishlist`, jest poza tą fazą)
Spec drift: none
Next: wynik testów w facts to SKIP, więc testy nie zostały uruchomione w tym przebiegu; T6 ma stojące uwagi recenzji: krytyczne zastrzeżenie, że test „nie zmienia przycisku „Dodaj do koszyka”: ten sam wariant i stan co bez serca” w app/products/[slug]/page.test.tsx:178 należy usunąć (DoD pokrywają istniejące przypadki), oraz werdykt FAIL recenzji bez wskazania, co poprawić; T2 bez czerwonego przebiegu testu (oceniony czytaniem); do zrobienia faza P2 (strona `/account/wishlist`, link w menu użytkownika, E2E, dokumentacja ARCHITECTURE.md i features/wishlist/CLAUDE.md).

## Tasks

- T1 - Model WishlistItem z migracją add_wishlist i kaskadą: done d791c36
- T2 - Akcja dodania produktu do listy życzeń: done ad4d7c9
- T3 - Akcja usunięcia produktu z listy życzeń: done 7540e8f
- T4 - Komponent serca listy życzeń: done bdd90b1
- T5 - Serce na karcie produktu na liście produktów: done 738d673
- T6 - Serce na stronie produktu obok Dodaj do koszyka: done 3990c9a

## Notes

### T1

- decision | Nazwa migracji i jej znacznik czasu | 20261216130000_add_wishlist, czyli po ostatniej istniejącej migracji (20261216120000_add_invoice)
- decision | Nazwa tabeli i kolumn WishlistItem | wishlist_item, user_id, product_id, created_at (konwencja snake_case jak w reszcie schematu); unique i indeks mapowane na (user_id, product_id) i (user_id, created_at)
- decision | Jak powstał SQL migracji | prisma migrate diff --from-schema (kopia schematu sprzed zmiany -> obecny schema.prisma), bez bazy; tylko CREATE TABLE, indeksy i dwa FK z ON DELETE CASCADE

### T2

- decision | Kod błędu listy życzeń | WISHLIST_PRODUCT_UNAVAILABLE z fabryką AppErrors.wishlistProductUnavailable; PRODUCT_UNAVAILABLE koszyka bez zmian
- decision | Co znaczy "dostępny produkt" przy dodaniu | isActive = true i co najmniej jeden wariant (product.repository.isProductListed, współdzielone LISTED); stan magazynu nie rozstrzyga (R7 nie wymienia braku stanu)
- decision | Role w akcji | requireRole(["CUSTOMER","ADMIN"]) przed walidacją wejścia; brak sesji daje UNAUTHORIZED
- decision | Idempotencja dodania | createMany z skipDuplicates (INSERT ON CONFLICT DO NOTHING), więc równoległe dodania nie rzucają P2002
- decision | Odczyt serwisu | getWishlistedProductIds(userId, productIds) zwraca przecięcie z listą użytkownika; pusta lista wejściowa nie woła bazy
- Minor | - | No red run: red log docs/\_specs/2026-12-16-14-09-23_wishlist/work/blocked/T2.md.red.log does not exist; the test is integration-only, so it was judged by reading (all four cases import modules and codes the diff adds, so each fails without the code)

### T3

- decision | Walidacja produktu przy usunięciu | brak sprawdzania istnienia/aktywności; removeFromWishlist to samo deleteMany(userId, productId), więc R6 i R8 dają sukces bez osobnych gałęzi
- decision | Role w akcji | requireRole(["CUSTOMER","ADMIN"]) jak w dodaniu; schemat osobny removeFromWishlistSchema (z.uuid)

### T4

- decision | Props serca (task ich nie podaje) | productId, initialInWishlist, isAuthenticated, className? ; rodzic (PLP/PDP) podaje stan z getWishlistedProductIds i sesji oraz pozycjonuje serce przez className
- decision | Przekierowanie gościa | router.push na ROUTES.LOGIN?callbackUrl=<encodeURIComponent(ścieżka[?query])> z usePathname/useSearchParams, jak HeaderAuth
- decision | Obsługa błędu akcji | toast.error(t(error.message, error.params)) dla każdego typu błędu (WISHLIST_PRODUCT_UNAVAILABLE -> „Ten produkt jest niedostępny"); odrzucona obietnica akcji -> errors.unexpected; bez importu showCartActionError z featuru koszyka

### T5

- decision | Props ProductCard (task ich nie podaje) | inWishlist i isAuthenticated wymagane (bez domyślnych, by pominięcie nie dało cichego stanu gościa); serce w kontenerze `relative flex` obok Link, className `absolute right-2 top-2`
- decision | Skąd stan serc na PLP | page.tsx: auth() równolegle z listProducts; getWishlistedProductIds(userId, id kart tej strony) tylko z sesją; isAuthenticated = Boolean(userId) (admin też)

### T6

- decision | Układ serca na PDP (task nie podaje) | AddToCartForm (bez zmian) owinięty w div `min-w-0 flex-1 sm:flex-none` i obok niego serce `size-11 border` w kontenerze `flex items-end gap-3`; size-11 = wysokość przycisku h-11, a items-end trzyma serce na linii przycisku także gdy pole ilości jest nad nim (mobile)
- decision | Skąd isAuthenticated | `auth()` na stronie; userId z sesji (klient lub admin) -> getWishlistedProductIds(userId, [product.id]); brak sesji -> serce gościa bez zapytania do listy
- malformed | Critical | app/products/[slug]/page.test.tsx:178 | Test | The new test "nie zmienia przycisku „Dodaj do koszyka”: ten sam wariant i stan co bez serca" proves no decision of the diff: it repeats at the same layer the existing parameterised case "przycisk „Dodaj do koszyka” przy wariancie startowym ze stanem: stan 0 jest wyłączony" (stock 0 -> disabled) and adds an assertion on a constant attribute, which `## Earned` says never to test:
  expect(add).toBeDisabled()
  expect(add).toHaveAttribute("type", "submit")
  | Delete this test; DoD.4 is already held by the existing "przycisk „Dodaj do koszyka” ... jest wyłączony" cases, which still pass with the wrapper div.
- review | returned FAIL with no finding a coder can act on

## Phases

- Issue #78. Poza zakresem: lista życzeń dla gościa, udostępnianie listy, powiadomienia o spadku ceny lub dostępności (issue #78).
- Produkt „wyłączony” to `isActive = false` albo bez wariantów; jego PDP daje 404 (`getBySlug`).

### P1 - Serce na PLP i PDP (built)

- Model `WishlistItem` (`id`, `userId`, `productId`, `createdAt`), unikalna para `(userId, productId)`, `onDelete: Cascade` do `User` i `Product`, indeks `(userId, createdAt)`, migracja `add_wishlist` (Q6); odrzucona opcja: tablica `productId` w `User`.
- Dodanie produktu już obecnego i usunięcie nieobecnego kończą się sukcesem, serce zgodne z bazą (Q7); odrzucona opcja: błąd przy duplikacie.
- Dodanie produktu wyłączonego lub nieistniejącego: błąd „Ten produkt jest niedostępny” w toaście, serce wraca do pustego; usunięcie działa zawsze (Q8).
- Serce `Heart` (lucide-react) pusta/wypełniona; na karcie PLP w prawym górnym rogu obrazka obok linku karty, nie w nim; na PDP obok „Dodaj do koszyka” (Q2).
- Klik zmienia stan od razu, przy błędzie stan wraca i toast z błędem, bez toastu przy sukcesie, `aria-label` „Dodaj do listy życzeń” / „Usuń z listy życzeń” (Q2); odrzucona opcja: toast przy sukcesie.
- Niezalogowany: klik serca na PLP lub PDP przenosi na `/login?callbackUrl=<bieżąca ścieżka z parametrami>`, bez automatycznego dodania po zalogowaniu (Q1).
- Testy integracyjne akcji dodania i usunięcia (Q9).
- Musi dalej działać: karta PLP prowadzi do PDP, „Dodaj do koszyka” bez zmian.

### P2 - Strona listy życzeń

- Strona `/account/wishlist`: kolejność od ostatnio dodanego; pozycja ma zdjęcie główne, nazwę, cenę jak na karcie PLP, link do PDP i przycisk „Usuń”; bez stronicowania, bez limitu, bez dodawania do koszyka; pusta lista: „Twoja lista życzeń jest pusta” i link do `/products` (Q4); odrzucona opcja: siatka kart PLP.
- Wyłączony produkt zostaje na liście ze zdjęciem i nazwą, bez ceny i linku, z etykietą „Niedostępny”, można go usunąć; brak stanu magazynowego bez osobnego oznaczenia (Q3); odrzucone opcje: etykieta „Brak w magazynie”, ukrywanie wyłączonych.
- Lista prywatna dla konta; strona chroniona jak `/account/orders` (proxy.ts i `auth()` z przekierowaniem na logowanie z `callbackUrl`).
- Link „Lista życzeń” w menu użytkownika (components/layout/user-menu.tsx) pod „Moje zamówienia”, dla każdego zalogowanego, także admina; bez licznika w nagłówku (Q5); odrzucona opcja: ikona z licznikiem.
- E2E: zalogowany dodaje sercem na PLP, widzi produkt na `/account/wishlist`, usuwa go, serce na PDP jest puste; niezalogowany po kliknięciu serca ląduje na logowaniu z `callbackUrl` (Q9).
- Dokumentacja: ARCHITECTURE.md dostaje `WishlistItem` w modelu danych i na diagramie ER, Wishlist w §16 Faza 3 oznaczona jako zrobiona; nowy features/wishlist/CLAUDE.md opisuje reguły powtórzeń i niedostępnego produktu (Q10).
