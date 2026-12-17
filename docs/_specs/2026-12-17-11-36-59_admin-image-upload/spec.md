# #76 Admin, obrazki produktów (P2 - Upload przez UploadThing)

Admin wgrywa nowe zdjęcia produktu przez UploadThing z formularza produktu.

## Goal

Admin tworzy i edytuje produkty, ale nowe zdjęcia dodaje dziś tylko programista przez obrazki w repo i seed (GitHub issue #76). P1 (zbudowany) dał w formularzu produktu siatkę obrazków z przesuwaniem i usuwaniem. P2 pozwala adminowi samodzielnie wgrywać nowe zdjęcia, bez udziału programisty.

## Requirements

- R1: Formularz produktu admina ma przycisk „Dodaj zdjęcia” (komponent `Button` projektu z ukrytym polem pliku), który pozwala wybrać wiele plików naraz i wgrywa je do UploadThing; teksty pola są po polsku z i18n.
  - R1.1: tworzenie produktu
  - R1.2: edycja produktu
- R2: Wgrane obrazki trafiają na koniec siatki i można je przesuwać i usuwać jak pozostałe.
- R3: Endpoint `/api/uploadthing` przyjmuje plik tylko od zalogowanego admina; inaczej odrzuca go przed wgraniem.
- R4: Wgrywanie odrzuca plik z komunikatem po polsku przy polu obrazków i nie dodaje go do siatki.
  - R4.1: typ inny niż JPEG, PNG, WebP
  - R4.2: plik większy niż 4 MB
  - R4.3: plik, przez który liczba obrazków w siatce (zapisanych i wgranych) przekroczyłaby 10
- R5: W trakcie wgrywania pole obrazków pokazuje „Wgrywanie…”, a „Zapisz” jest wyłączony do końca wgrywania.
- R6: Błąd wgrywania pokazuje komunikat przy polu obrazków, a reszta formularza zostaje bez zmian.
  - R6.1: błąd sieci
  - R6.2: brak `UPLOADTHING_TOKEN`
  - R6.3: odrzucenie przez serwer
- R7: Akcja zapisu przyjmuje nowy obrazek jako parę `{url, key}`, gdzie url to `https://<appId>.ufs.sh/f/<key>`, `appId` pochodzi z `UPLOADTHING_TOKEN`, a klucz w adresie jest równy `key`; zapisany wiersz dostaje `path` = url i `uploadKey` = key.
- R8: Zapis kończy się błędem walidacji przy polu obrazków (`PRODUCT_IMAGES_INVALID`), bez zmian w bazie.
  - R8.1: url nowego obrazka z innego hosta niż `<appId>.ufs.sh` naszej aplikacji
  - R8.2: klucz w adresie różny od `key`
  - R8.3: brak `UPLOADTHING_TOKEN` na serwerze przy nowym obrazku
  - R8.4: lista obrazków dłuższa niż 10
- R9: Zapis przy tworzeniu produktu traktuje listę obrazków tak, jak poniżej. [CHANGED - was: przy tworzeniu niepusta lista obrazków odrzucona przed dostępem do bazy (R12 P1)]
  - R9.1: wgrane obrazki zapisują się razem z nowym produktem
  - R9.2: lista zawierająca id istniejącego obrazka jest odrzucana, bo nowy produkt ich nie ma
- R10: Pole `images` akcji zapisu produktu jest wymagane: wywołanie bez niego kończy się błędem walidacji i niczego nie kasuje. [CHANGED - was: brak pola dawał `[]`, więc wywołanie `updateProductAction` bez `images` kasowało wszystkie obrazki produktu]
- R11: Błąd zapisu `PRODUCT_IMAGES_INVALID` pokazuje komunikat przy sekcji obrazków formularza; sprawdza to test jednostkowy formularza.
- R12: Po udanym zapisie obrazki zdjęte z produktu są sprzątane tak, jak poniżej.
  - R12.1: obrazek z `uploadKey`: serwer usuwa jego plik z UploadThing
  - R12.2: błąd usunięcia pliku: trafia do logu i Sentry, a zapis się udaje
  - R12.3: obrazek z seeda (bez `uploadKey`): tylko znika z bazy
- R13: Obrazki zapisane z adresem `https://*.ufs.sh/f/**` wyświetlają się w aplikacji.
- R14: Dokumentacja opisuje upload przez UploadThing.
  - R14.1: nowy ADR (po angielsku, w formacie istniejących plików ADR) zastępuje ADR-011 i zapisuje ograniczenie z D7
  - R14.2: ADR-011 w dokumentacji architektury ma status „Superseded” z odnośnikiem do nowego ADR
  - R14.3: upload obrazków przez UI (UploadThing) z Fazy 3 w dokumentacji architektury oznaczony jako zrobiony
  - R14.4: przykładowy plik zmiennych środowiskowych zawiera `UPLOADTHING_TOKEN` z komentarzem

## Out of scope

- Sprzątanie plików wgranych, ale niezapisanych (porzucony formularz, obrazek usunięty przed zapisem): zostają w UploadThing (D7).
- Założenie aplikacji UploadThing i dodanie `UPLOADTHING_TOKEN` do zmiennych Vercel (Preview i Production): robi to sam użytkownik (założenie, nie decyzja).

## Must not change

- Przesuwanie, usuwanie, zapis kolejności, `isPrimary` pierwszego obrazka i `alt` „{nazwa}, zdjęcie {n}” z P1.
- Odrzucenie przy edycji id obrazka spoza produktu, błędem walidacji przed zapisem.
- Obrazki z seeda w `public/products/` wyświetlają się jak dziś.
- Build i CI działają bez `UPLOADTHING_TOKEN`.

## Decisions

- D1: Admin może wgrać obrazki już przy tworzeniu produktu (R9). Odrzucone: upload tylko na edycji, po pierwszym zapisie.
- D2: Własny przycisk „Dodaj zdjęcia” obsługiwany hookiem `useUploadThing` z `@uploadthing/react` (R1). Odrzucone: gotowy `UploadDropzone` UploadThing.
- D3: Nowy obrazek trafia do zapisu jako `{url, key}` sprawdzane względem `UPLOADTHING_TOKEN` (R7, R8). Odrzucone: przyjmowanie samego `key` i pytanie UploadThing (UTApi) o adres.
- D4: Limit 10 obrazków sprawdzany i przy wgrywaniu, i przy zapisie (R4.3, R8.4). Odrzucone: limit tylko przy wgrywaniu.
- D5: `images` wymagane w akcji zapisu i test komunikatu błędu przy sekcji obrazków (R10, R11). Odrzucone: zostawienie obu bez zmian.
- D6: Dozwolone JPEG, PNG, WebP, do 4 MB na plik, do 10 obrazków na produkt (R4). Odrzucone: JPEG/PNG/WebP/AVIF do 8 MB i 20 obrazków.
- D7: Pliki wgrane, ale niezapisane zostają w UploadThing bez sprzątania. Odrzucone: natychmiastowe kasowanie pliku usuniętego przed zapisem.
- D8: „Zapisz” wyłączony do końca wgrywania (R5). Odrzucone: zapis w trakcie wgrywania z utratą niewgranych.
- D9: W bazie `path` to pełny adres UploadThing i osobna kolumna `uploadKey` (R7). Odrzucone: tylko `path` i klucz wyciągany z adresu.
- D10: Plik obrazka zdjętego z produktu jest usuwany z UploadThing po zapisie (R12). Odrzucone: plik zostaje w UploadThing.
- D11: Nowy ADR zastępuje ADR-011 (R14). Odrzucone: przepisanie ADR-011 w miejscu.
- D12: Prawdziwy upload sprawdzany ręcznie na preview Vercel. Odrzucone: E2E z prawdziwym uploadem i tokenem w CI.

## Contracts

Endpoint UploadThing (R3, R4):

```
/api/uploadthing   tylko zalogowany admin; JPEG, PNG, WebP; do 4 MB na plik
```

Pole `images` akcji zapisu produktu (R7, R8, R9, R10):

```
images: wymagane, najwyżej 10 elementów, w kolejności z formularza; element to:
  - id (uuid) obrazka już zapisanego przy produkcie, albo
  - { url: "https://<appId>.ufs.sh/f/<key>", key: "<key>" }  nowy obrazek z UploadThing
```

Model `ProductImage` (R7, R12):

```
uploadKey  String?   null dla obrazków z seeda
```

Konfiguracja (R6.2, R13):

```
UPLOADTHING_TOKEN                     opcjonalny (z.string().min(1).optional())
next.config images.remotePatterns     https://*.ufs.sh/f/**
```

## Constraints

- Sprawdzanie roli w proxy nie obejmuje `/api/*`, więc R3 nie opiera się na nim.
- Bez `UPLOADTHING_TOKEN` aplikacja się buduje i działa; brak tokena daje tylko R6.2 i R8.3.

## Tests

Jednostkowe formularza produktu z zamockowanym uploaderem (R1-R6, R11); integracyjne akcji zapisu z zamockowanym UTApi (R7-R10, R12). Prawdziwy upload sprawdzany ręcznie na preview Vercel (D12).

## Code

- features/products/schemas.ts | `productFormSchema` ma `images: z.array(z.uuid()).default([])` | R7, R8, R10
- features/admin/components/admin-product-images-field.tsx | `AdminProductImagesField` dostaje zapisane obrazki jako prop, szuka ścieżki miniatury po id, zmienia listę id przez `setValue("images", ...)`; pokazuje błąd `images` z `role="alert"` bez testu | R1, R2, R4, R5, R6, R11
- features/products/repositories/product.repository.ts | `updateWithVariants` w transakcji sprawdza id obrazków (status `invalid-images`), `saveImages` usuwa obrazki spoza listy, ustawia `position`, `isPrimary`, `alt` | R7, R8, R12
- features/products/services/product.service.ts | `createProduct` odrzuca niepustą listę obrazków przed dostępem do bazy | R9
- lib/errors/app-error.ts | `AppErrors.productImagesInvalid()`, kod `PRODUCT_IMAGES_INVALID`, pole `images`, typ business | R8, R11
- i18n/pl/common/errors.json | tekst błędu `PRODUCT_IMAGES_INVALID` | R4, R6, R8
- prisma/schema.prisma:132-144 | model `ProductImage` (`id`, `productId`, `path`, `alt`, `position`, `isPrimary`), partial unique index jednego głównego na produkt | R7, R12
- next.config.ts | brak klucza `images` (brak remotePatterns), brak nagłówków CSP | R13
- env.ts | walidacja env (@t3-oss/env-nextjs), opcjonalne sekrety jako `z.string().min(1).optional()` | R6.2, R8.3
- .env.example | brak zmiennych UploadThing | R14.4
- package.json | brak `uploadthing` i `@uploadthing/react` | R1
- lib/auth/require-role.ts | `requireRole(["ADMIN"])` używane przez akcje admina z `toActionResult` | R3
- proxy.ts | sprawdza rolę dla `/admin/:path*` i `/account/:path*`, nie dla `/api/*` | R3
- ARCHITECTURE.md:3236 | ADR-011 „Obrazki produktów lokalnie w repo (faza 1), UploadThing w fazie 3” | R14.2
- ARCHITECTURE.md:2695 | §16 wiersz „Admin: upload obrazków przez UI (UploadThing) (Faza 3)” | R14.3
- ARCHITECTURE.md:3143 | „Image upload (UploadThing) dla admin” | R14.3
- docs/adr/ | pliki ADR `YYYYMMDDHHMMSS-kebab-title.md`, po angielsku: tytuł, „Status: accepted (YYYY-MM-DD)”, kontekst i decyzja prozą, „Rejected: ...”, „Consequences: ...” | R14.1

## Phases

- Wspólne: obrazki zarządzane w formularzu produktu admina (tworzenie i edycja), zapis z „Zapisz” w transakcji produktu (decyzja 1.1, odrzucone: osobna sekcja z natychmiastowym zapisem).
- Wspólne: przy zapisie `position` 0..n-1 w kolejności z formularza i `isPrimary` tylko dla pierwszego; zapytania odczytu bez zmian (decyzja 2.1, odrzucone: usunięcie `isPrimary`).
- Wspólne: `alt` „{nazwa produktu}, zdjęcie {n}” ustawiany przy zapisie, bez edycji przez admina, także dla obrazków z seeda (decyzja 4.1).
- Wspólne: obrazki z seeda zostają w `public/products/` i działają jak dziś; poza zakresem: obrazki per wariant, edycja i kadrowanie w przeglądarce, migracja obrazków z seeda do UploadThing, przeciąganie myszą.

### P1 - Kolejność i usuwanie obrazków w formularzu produktu (built)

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
