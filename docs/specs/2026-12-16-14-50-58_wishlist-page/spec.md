# Lista życzeń klienta - strona listy życzeń (P2)

Strona konta z listą życzeń zalogowanego klienta, z usuwaniem pozycji i linkiem w menu użytkownika.

## Goal

Po fazie P1 zalogowany klient zaznacza produkty sercem na liście produktów i na stronie produktu, ale nie ma miejsca, w którym zobaczy i uporządkuje swoją listę życzeń (issue #78). Bez takiej strony zaznaczanie produktów nie daje klientowi żadnej wartości.

## Requirements

- R1: Strona `/account/wishlist` pokazuje wyłącznie pozycje listy życzeń zalogowanego użytkownika, w kolejności od ostatnio dodanej.
- R2: Każda pozycja ma zdjęcie główne produktu, jego nazwę, cenę w tej samej postaci co na karcie listy produktów („od {cena}”), link do strony produktu i przycisk „Usuń”.
- R3: Strona pokazuje wszystkie pozycje naraz, bez stronicowania i bez limitu, i nie oferuje dodania produktu do koszyka.
- R4: Pusta lista pokazuje tekst „Twoja lista życzeń jest pusta” i link do `/products`.
- R5: Niedostępność produktu na liście życzeń:
  - R5.1: produkt wyłączony zostaje na liście ze zdjęciem i nazwą, bez ceny i bez linku do strony produktu, z etykietą „Niedostępny”, i można go usunąć przyciskiem „Usuń”
  - R5.2: produkt bez stanu magazynowego nie ma osobnego oznaczenia
- R6: Strona jest chroniona tak jak `/account/orders`: niezalogowany użytkownik trafia na `/login?callbackUrl=/account/wishlist`.
- R7: Strona ma nagłówek `h1` „Lista życzeń” i tytuł karty „Lista życzeń | DeskGear”, w tym samym układzie co `/account/orders`.
- R8: Klik „Usuń” od razu usuwa pozycję z widoku:
  - R8.1: przy sukcesie: pozycja znika, bez toastu
  - R8.2: gdy usunięcie zwróci błąd: pozycja wraca i pojawia się toast z błędem
  - R8.3: gdy zniknie ostatnia pozycja: strona pokazuje pusty stan z R4
- R9: Usunięcie pozycji z listy życzeń odświeża stronę `/account/wishlist`. [CHANGED - was: akcja usunięcia nie odświeża żadnej ścieżki (bez `revalidatePath`)]
- R10: Dostęp do listy życzeń z nawigacji:
  - R10.1: menu użytkownika ma link „Lista życzeń” do `/account/wishlist`, pod pozycją „Zamówienia”, dla każdego zalogowanego, także admina
  - R10.2: nagłówek strony nie ma licznika listy życzeń
- R11: Test strony produktu „nie zmienia przycisku „Dodaj do koszyka”: ten sam wariant i stan co bez serca” zostaje usunięty. [REMOVES - reason: istniejące przypadki przycisku nadal pokrywają ten warunek (uwaga recenzji T6 z P1)]
- R12: Testy E2E w przeglądarce pokrywają przebiegi:
  - R12.1: zalogowany klient klika serce na karcie listy produktów, widzi produkt na `/account/wishlist`, klika „Usuń”, produkt znika, a serce na stronie tego produktu jest puste
  - R12.2: niezalogowany klika serce na karcie listy produktów i ląduje na `/login` z parametrem `callbackUrl`
- R13: Dokumentacja architektury zawiera model `WishlistItem` i oznacza listę życzeń jako zrobioną:
  - R13.1: listing modeli danych zawiera model `WishlistItem`
  - R13.2: diagram ER zawiera model `WishlistItem`
  - R13.3: w §16 Faza 3 lista życzeń jest oznaczona jako zrobiona
  - R13.4: na liście zadań w dalszej części dokumentu lista życzeń jest oznaczona jako zrobiona
- R14: Moduł listy życzeń dostaje własny dokument zasad, który opisuje reguły:
  - R14.1: powtórne dodanie i usunięcie nieobecnego produktu kończą się sukcesem
  - R14.2: dodanie produktu wyłączonego lub nieistniejącego daje błąd „Ten produkt jest niedostępny”
  - R14.3: usunięcie działa zawsze
  - R14.4: serce gościa prowadzi na logowanie bez automatycznego dodania

## Out of scope

- Lista życzeń dla gościa.
- Udostępnianie listy życzeń.
- Powiadomienia o spadku ceny lub dostępności.

## Must not change

- Serce na karcie listy produktów i na stronie produktu oraz akcje z P1 zachowują się jak dotąd, poza odświeżaniem z R9.
- Menu użytkownika dla admina dalej pokazuje link admina.

## Decisions

- D1: Pozycje listy życzeń mają własny układ z R2; odrzucona opcja: siatka kart z listy produktów.
- D2: Produkt wyłączony zostaje na liście z etykietą z R5; odrzucone opcje: etykieta „Brak w magazynie”, ukrywanie wyłączonych.
- D3: Dostęp do listy przez link w menu użytkownika z R10; odrzucona opcja: ikona z licznikiem w nagłówku.
- D4: „Usuń” zmienia widok od razu, a błąd go cofa (R8); odrzucona opcja: czekanie na wynik akcji i toast „Usunięto z listy życzeń”.
- D5: Nagłówek strony bez liczby pozycji (R7); odrzucona opcja: „Moja lista życzeń (n)”.

## Tests

Strona konta: test integracyjny renderujący stronę do statycznego HTML z mockowaną sesją i prawdziwą bazą, jak test strony zamówień. Usuwanie z widoku (R8): test jednostkowy komponentu klienta w jsdom. Odświeżanie po usunięciu (R9): istniejący test integracyjny akcji usunięcia. Przebiegi z R12: Playwright.

## Code

- features/wishlist | akcje `add-to-wishlist.action.ts` i `remove-from-wishlist.action.ts`, obie bez `revalidatePath` | R8, R9
- features/wishlist/services/wishlist.service.ts | `addToWishlist`, `removeFromWishlist`, `getWishlistedProductIds`; brak odczytu pełnej listy pozycji klienta | R1, R2
- features/wishlist/repositories/wishlist.repository.ts | `createIfAbsent`, `deleteByUserAndProduct`, `findProductIds` | R1
- features/wishlist/components/wishlist-heart.tsx | komponent `WishlistHeart` | R12
- i18n/pl/wishlist/wishlist.json | teksty listy życzeń | R2, R4, R5, R7
- prisma/schema.prisma | model `WishlistItem` z `userId`, `productId`, `createdAt`, indeks `(userId, createdAt)` | R1, R13
- features/products/repositories/product.repository.ts:49 | `LISTED`: produkt wyłączony, gdy `isActive = false` albo nie ma wariantów | R5
- components/shared/product-card.tsx:62 | cena karty jako `t("products.list.priceFrom", { price: formatMoney(product.priceFrom) })` | R2
- app/account/orders/page.tsx:13-14 | `metadata.title = \`${t("orders.list.title")} | DeskGear\``, nagłówek `h1` z tym tekstem (linia ~42) | R7
- app/account/orders/page.tsx:27-35 | `auth()` z `redirect` na `${ROUTES.LOGIN}?callbackUrl=...` | R6
- app/account/orders/[orderNumber]/page.tsx | strona szczegółów zamówienia, jedyna obok listy zamówień strona konta | R6
- proxy.ts | matcher `/account/:path*` | R6
- lib/routes.ts | `ACCOUNT_ORDERS: "/account/orders"`, brak trasy listy życzeń | R6, R10
- components/layout/user-menu.tsx | link `ROUTES.ACCOUNT_ORDERS` z tekstem `t("nav.orders")`, pod nim link admina tylko dla roli ADMIN | R10
- i18n/pl/common/nav.json:8 | `nav.orders` „Zamówienia” | R10
- app/products/[slug]/page.test.tsx:178 | test „nie zmienia przycisku „Dodaj do koszyka”: ten sam wariant i stan co bez serca” | R11
- tests/e2e/user-journey.spec.ts:50 | logowanie inline `logIn()` | R12
- ARCHITECTURE.md:3122 | §16 Faza 3 z pozycją Wishlist | R13
- ARCHITECTURE.md:3290 | lista z pozycją Wishlist | R13
- features/wishlist/CLAUDE.md | nie istnieje | R14
- tests/integration/account-orders.integration.test.ts | `renderToStaticMarkup`, sesja mockowana `vi.mock("@/lib/auth/auth")`, prawdziwa baza | R1, R2, R3, R4, R5, R6, R7
- tests/integration/wishlist-remove.integration.test.ts | test integracyjny akcji usunięcia | R9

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
