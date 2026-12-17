# #76 Admin, obrazki produktów (P1 - kolejność i usuwanie obrazków w formularzu produktu)

Admin zmienia kolejność obrazków produktu i usuwa je w formularzu produktu.

## Goal

Admin tworzy i edytuje produkty, ale obrazki dodaje dziś tylko programista przez pliki w repozytorium i seed, a formularz produktu w ogóle ich nie dotyka. Admin ma sam zarządzać zdjęciami produktu w formularzu produktu. Ta faza daje mu zmianę kolejności i usuwanie istniejących obrazków, a wraz z kolejnością wybór obrazka głównego.

## Requirements

- R1: Formularz produktu admina pokazuje obrazki produktu jako siatkę miniatur w kolejności zapisu.
  - R1.1: tworzenie produktu
  - R1.2: edycja produktu
- R2: Pierwszy obrazek w siatce ma etykietę „Główne”.
- R3: Nowy produkt jest bez obrazków, bo nie da się dodać obrazka.
  - R3.1: formularz tworzenia pokazuje pustą siatkę obrazków
  - R3.2: nowy produkt zapisuje się bez obrazków
  - R3.3: nowy produkt pokazuje zaślepkę jak dziś
- R4: Każdy obrazek w siatce ma przyciski „Przesuń w lewo”, „Przesuń w prawo” i „Usuń”.
- R5: Skrajne przyciski przesuwania są wyłączone.
  - R5.1: „Przesuń w lewo” pierwszego obrazka
  - R5.2: „Przesuń w prawo” ostatniego obrazka
- R6: Zmiany obrazków trafiają do bazy tylko przez „Zapisz”.
  - R6.1: po kliknięciu „Zapisz” zapisują się razem z resztą produktu, w tej samej transakcji co produkt
  - R6.2: bez „Zapisz” w bazie nic się nie zmienia
- R7: Przy zapisie obrazki dostają `position` 0..n-1 w kolejności z formularza, a `isPrimary = true` ma tylko pierwszy (pozostałe `false`).
- R8: Przy zapisie `alt` każdego obrazka ustawia się na „{nazwa produktu}, zdjęcie {n}”, gdzie n to pozycja liczona od 1.
  - R8.1: admin nie edytuje `alt`
  - R8.2: obrazki z seeda dostają ten sam wzór, gdy admin zapisze ich produkt
- R9: Zmiana kolejności obrazków i zapis zmieniają obrazek główny.
  - R9.1: karty listy produktów
  - R9.2: strona produktu
- R10: Usunięcie obrazka w formularzu i zapis usuwają ten obrazek.
  - R10.1: wiersz `ProductImage` znika z bazy
  - R10.2: obrazek znika ze strony produktu
- R11: Akcja zapisu produktu przyjmuje w liście obrazków tylko obrazki już zapisane przy tym produkcie; każdy inny obrazek kończy zapis błędem walidacji, bez zmian w bazie.
  - R11.1: obcy id
  - R11.2: obrazek innego produktu
  - R11.3: dowolny inny adres
- R12: Przy tworzeniu produktu lista obrazków musi być pusta; niepusta kończy zapis błędem walidacji jak w R11, bez zmian w bazie.

## Out of scope

- Dodawanie nowych obrazków do produktu (faza P2 w Phases).
- Obrazki per wariant.
- Edycja i kadrowanie obrazków w przeglądarce.
- Migracja obrazków z seeda do UploadThing.
- Przeciąganie obrazków myszą.
- Edycja `alt` przez admina.
- Zmiana zapytań odczytu obrazków list produktów, koszyka, listy życzeń i strony produktu.

## Must not change

- Obrazki z seeda wyświetlają się jak dziś; plik usuniętego obrazka z seeda zostaje w repozytorium.
- Zapis produktu bez zmian obrazków zachowuje dotychczasowy zapis produktu i wariantów.
- Admin nadal nie usuwa produktów (tylko je wyłącza).
- Zapis produktu dalej sprawdza rolę ADMIN.
- Produkt bez obrazków dalej pokazuje zaślepkę.

## Decisions

- D1: Obrazki są częścią formularza produktu, przy tworzeniu i edycji, a ich zmiany zapisują się z „Zapisz” (R1, R6). Odrzucone: osobna sekcja „Zdjęcia” tylko na edycji z natychmiastowym zapisem każdej zmiany.
- D2: Obrazek główny wyznacza `isPrimary` ustawiany przy zapisie pierwszemu obrazkowi (R7), zapytania odczytu bez zmian. Odrzucone: usunięcie `isPrimary` z modelu i wybór głównego po najniższym `position`.
- D3: `alt` ustawiany automatycznie przy zapisie (R8). Odrzucone: pole „Opis zdjęcia” wymagane dla każdego obrazka; oraz zachowanie dotychczasowego `alt` obrazków z seeda.
- D4: Kolejność zmieniana przyciskami (R4, R5), bez przeciągania myszą i bez nowej biblioteki. Odrzucone: przeciąganie myszą z nową biblioteką (np. dnd-kit).
- D5: Zapis sprawdza obrazki z listy (R11, R12). Odrzucone: brak sprawdzania obrazków przy zapisie.

## Constraints

- Produkt ma najwyżej jeden obrazek główny (wymusza to baza); para (produkt, `position`) nie jest unikalna w bazie.
- Teksty interfejsu po polsku w plikach i18n; dziś nie ma tam kluczy obrazków.

## Tests

Testy jednostkowe komponentu formularza admina (siatka, etykieta „Główne”, przesuwanie, wyłączone skrajne przyciski, usuwanie); testy integracyjne akcji zapisu produktu (kolejność, `isPrimary` pierwszego, `alt`, usunięcie, odrzucony obcy obrazek bez zmian w bazie); E2E zmiany kolejności i usunięcia na obrazkach z seeda, bez UploadThing.

## Code

- prisma/schema.prisma:132-144 | model `ProductImage`: `id`, `productId`, `path String`, `alt String` (wymagane), `position Int @default(0)`, `isPrimary Boolean @default(false)`, relacja do `Product` z `onDelete: Cascade`, `@@index([productId])`, bez unikalności `(productId, position)` | R7, R8, R10
- prisma/migrations/20260602114637_add_catalog_constraints/migration.sql:8-13 | partial unique index `product_image_one_primary_per_product_idx` - najwyżej jeden obrazek główny na produkt | R7
- features/products/repositories/product.repository.ts:89-92 | `LIST_INCLUDE` wybiera obrazek główny po `isPrimary: true` dla kart listy produktów i listy życzeń | R9
- features/wishlist/repositories/wishlist.repository.ts | lista życzeń korzysta z `LIST_INCLUDE` | R9
- features/cart/repositories/cart.repository.ts:40-45 | koszyk wybiera obrazek główny po `isPrimary: true` | R7
- features/products/repositories/product.repository.ts:197-198 | galeria strony produktu sortuje `[{isPrimary:"desc"},{position:"asc"},{id:"asc"}]` | R9, R10
- features/admin/components/admin-product-form.tsx | formularz admina produktu (react-hook-form + `productFormSchema`), nie dotyka obrazków | R1, R2, R4, R5
- features/products/schemas.ts:190-219 | `productFormSchema` bez obrazków | R6, R11, R12
- app/admin/products/new/page.tsx | strona tworzenia produktu | R1, R3
- app/admin/products/[id]/page.tsx | strona edycji produktu, `getProductForAdmin` | R1
- features/products/repositories/product.repository.ts:373-400 | `findByIdForAdmin` bez obrazków | R1
- features/admin/actions/create-product.action.ts | `toActionResult`, `requireRole(["ADMIN"])`, `productFormSchema.parse`, `createProduct`, `revalidatePath("/", "layout")` | R6, R12
- features/admin/actions/update-product.action.ts | `toActionResult`, `requireRole(["ADMIN"])`, `productFormSchema.parse`, `updateProduct`, `revalidatePath("/", "layout")` | R6, R11
- features/products/services/product.service.ts:101 | serwis `createProduct` | R6, R12
- features/products/services/product.service.ts:111 | serwis `updateProduct` | R6, R7, R8, R10
- features/products/repositories/product.repository.ts:431 | zapis tworzenia produktu w `prisma.$transaction` | R6
- features/products/repositories/product.repository.ts:503 | zapis edycji produktu w `prisma.$transaction` | R6, R7, R8, R10
- prisma/seed.ts:403-452 | seed tworzy obrazki: główny `{prefix}.jpg` z `position 0, isPrimary true`, dodatkowe `{prefix}-{m}.jpg` z `position m, isPrimary false`, `path` `/products/<plik>.jpg` | R7, R8
- public/products/ | 146 plików JPG obrazków z seeda | R10
- i18n/pl/admin/admin.json | brak kluczy obrazków | R1, R2, R4
- features/admin/components/admin-product-form.test.tsx | istniejące testy jednostkowe formularza admina | R1, R2, R4, R5
- tests/integration/admin-save-product.integration.test.ts | istniejące testy integracyjne zapisu produktu | R7, R8, R10, R11
- app/admin/products/[id]/page.test.tsx | istniejące testy strony edycji produktu | R1
- tests/e2e/admin-products.spec.ts | istniejące E2E admina produktów | R9, R10

## Phases

- Wspólne: obrazki zarządzane w formularzu produktu admina (tworzenie i edycja), zapis z „Zapisz” w transakcji produktu (decyzja 1.1, odrzucone: osobna sekcja z natychmiastowym zapisem).
- Wspólne: przy zapisie `position` 0..n-1 w kolejności z formularza i `isPrimary` tylko dla pierwszego; zapytania odczytu bez zmian (decyzja 2.1, odrzucone: usunięcie `isPrimary`).
- Wspólne: `alt` „{nazwa produktu}, zdjęcie {n}” ustawiany przy zapisie, bez edycji przez admina, także dla obrazków z seeda (decyzja 4.1).
- Wspólne: obrazki z seeda zostają w `public/products/` i działają jak dziś; poza zakresem: obrazki per wariant, edycja i kadrowanie w przeglądarce, migracja obrazków z seeda do UploadThing, przeciąganie myszą.

### P1 - Kolejność i usuwanie obrazków w formularzu produktu

- Siatka miniatur w formularzu (tworzenie i edycja) w kolejności zapisu, pierwszy z etykietą „Główne”; nowy produkt ma pustą siatkę.
- Przyciski „Przesuń w lewo”, „Przesuń w prawo”, „Usuń”; skrajne przesunięcia wyłączone; bez nowej biblioteki (decyzja 9.1, odrzucone: przeciąganie z dnd-kit).
- Zmiana kolejności i zapis zmieniają obrazek główny na PLP i PDP; usunięcie i zapis usuwają obrazek z bazy i z PDP, plik seedowy w repo zostaje.
- Akcja zapisu przyjmuje tylko obrazki już zapisane przy tym produkcie; inne kończą zapis błędem walidacji bez zmian w bazie (decyzja 8.1).
- Testy: jednostkowe formularza, integracyjne zapisu (kolejność, główny, alt, usunięcie, odrzucony obcy obrazek), E2E kolejności i usunięcia na obrazkach z seeda (decyzja 10.1).

### P2 - Upload przez UploadThing

- Pakiet UploadThing i endpoint `/api/uploadthing` przyjmujący plik tylko od zalogowanego admina, inaczej odrzucenie przed wgraniem (decyzja 8.1).
- Dozwolone: JPEG, PNG, WebP, do 4 MB na plik, do 10 obrazków na produkt; odrzucenie (typ, rozmiar, liczba) pokazuje komunikat po polsku przy polu obrazków i nie dodaje pliku (decyzja 3.1, odrzucone: JPEG/PNG/WebP/AVIF do 8 MB i 20 obrazków).
- W trakcie wgrywania pole pokazuje „Wgrywanie…”, a „Zapisz” jest wyłączony do końca wgrywania; błąd wgrywania (sieć, brak tokena, odrzucenie przez serwer) pokazuje komunikat przy polu, reszta formularza zostaje (decyzja 11.1, odrzucone: zapis w trakcie wgrywania z utratą niewgranych).
- W bazie `path` to pełny adres `https://<app>.ufs.sh/f/<klucz>`; nowa kolumna `uploadKey` (nullable, null dla seeda); `images.remotePatterns` w next.config.ts dla `https://*.ufs.sh/f/**` (decyzja 7.1, odrzucone: tylko `path` i klucz wyciągany z adresu).
- Akcja zapisu przyjmuje dodatkowo adresy z hosta naszej aplikacji UploadThing (decyzja 8.1).
- Po udanym zapisie serwer usuwa z UploadThing pliki obrazków zdjętych z produktu; błąd usunięcia trafia do logu i Sentry, a zapis się udaje; obrazki z seeda tylko znikają z bazy (decyzja 5.1, odrzucone: plik zostaje w UploadThing).
- Pliki wgrane, ale niezapisane (porzucony formularz, usunięty przed zapisem) zostają w UploadThing bez sprzątania; ograniczenie zapisane w ADR (decyzja 6.1, odrzucone: natychmiastowe kasowanie pliku usuniętego przed zapisem).
- `UPLOADTHING_TOKEN` opcjonalny w env.ts (build i CI bez niego); bez tokena wgrywanie pokazuje komunikat błędu (decyzja 10.1).
- Testy: jednostkowe formularza z zamockowanym uploaderem, integracyjne zapisu (adres UploadThing, usuwanie pliku przez zamockowane UTApi); prawdziwy upload sprawdzany ręcznie na preview Vercel (decyzja 10.1, odrzucone: E2E z prawdziwym uploadem i tokenem w CI).
- Dokumentacja: nowy ADR w docs/adr/ (format istniejących plików) zastępuje ADR-011; ADR-011 w ARCHITECTURE.md dostaje status „Superseded” z odnośnikiem; §16 Faza 3 upload oznaczony jako zrobiony; `UPLOADTHING_TOKEN` w `.env.example` z komentarzem (decyzja 12.1, odrzucone: przepisanie ADR-011 w miejscu).
- Założenie: użytkownik sam zakłada aplikację UploadThing i dodaje `UPLOADTHING_TOKEN` do zmiennych Vercel (Preview i Production).
