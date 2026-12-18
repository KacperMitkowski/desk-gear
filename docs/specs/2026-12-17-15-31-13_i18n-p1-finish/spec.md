# #77 i18n P1 - dokończenie (next-intl w sklepie, teksty EN, wykrywanie języka i przełącznik)

Dokończenie fazy P1 #77: recenzja i commit napisanego już kodu, brakujące tłumaczenia, zielone typy i testy.

## Goal

Poprzedni przebieg P1 #77 zakończył się z 9 z 15 zadań: T5-T9 wstrzymało sprawdzenie drzewa, bo wzorzec `*.tsx` w polu Files planu zamienił się w `_.tsx` (błąd wtyczki, nie kodu), T4 nie przeszedł przez polski aria-label placeholdera zdjęcia, a T15 pominięto. Klient w języku „en” widzi nadal polskie teksty tam, gdzie kod nie jest zrecenzowany i scommitowany. Ta faza dokańcza P1, aby sklep w „en” był po angielsku, a typy i testy przechodziły.

## Requirements

- R1: Kod zadań T4-T9 napisany w poprzednim przebiegu jest zrecenzowany, znalezione błędy naprawione, braki uzupełnione, a całość zacommitowana (D1).
- R2: Komponenty sklepu biorą teksty z next-intl (komponenty serwerowe synchronicznie, jak paginacja i karta produktu); wyrenderowane w „en” z komunikatami EN pokazują tekst EN, a w „pl” teksty identyczne jak przed zmianą.
  - R2.1: wspólne komponenty sklepu: raport błędu, paginacja, karta produktu (T4)
  - R2.2: komponenty formularzy wraz z nowym tłumaczem błędów (T5)
  - R2.3: komponenty logowania i rejestracji (T6)
  - R2.4: komponenty koszyka i checkoutu (T7)
  - R2.5: komponenty zamówień (T8)
  - R2.6: komponenty listy życzeń oraz filtry, galeria, pusty stan i sortowanie produktów (T9)
- R3: Formatowanie atrybutów wariantu przyjmuje opcjonalną funkcję tłumaczącą, domyślnie polską; maile, PDF, zamówienia i serwisy wołają je bez zmian i zostają po polsku (decyzja 18.1 z P1).
- R4: aria-label placeholdera zdjęcia produktu (renderowanego przez kartę produktu) pochodzi z next-intl; w „en” jest po angielsku. [CHANGED - was: aria-label zawsze po polsku]
- R5: Przycisk przełącznika języka ma aria-label z nowego klucza `layout.header.localeSwitcher` (D2). [CHANGED - was: brak aria-label, nazwą przycisku jest widoczny kod „PL”/„EN”]
  - R5.1: „pl”: „Zmień język (obecnie: polski)”
  - R5.2: „en”: „Change language (current: English)”
- R6: Test zgodności kluczy pl/en obejmuje klucz z R5.
- R7: `npx tsc --noEmit` kończy się bez błędów. [CHANGED - was: 5 błędów: TS2322 w mocku `next-intl/server` w 4 testach stron i import nieistniejącego już `metadata` w teście integracyjnym listy życzeń]
- R8: Test integracyjny listy życzeń sprawdza tytuł „Lista życzeń | DeskGear” przez `generateMetadata` strony. [CHANGED - was: przez statyczne `metadata`, które T10 zamienił na `generateMetadata`]
- R9: Oba testy nagłówka z koszykiem przechodzą bez zmiany asercji. [CHANGED - was: padają, bo mock `next/navigation` nie ma `useRouter`, którego używa przełącznik języka dodany do nagłówka w T3]
  - R9.1: „pokazuje w ikonie koszyka itemCount…”
  - R9.2: „błąd odczytu koszyka loguje…”
- R10: Wszystkie testy unit i integracyjne (`npm test`) przechodzą.
- R11: Testy e2e Playwright przechodzą, w tym test wykrywania języka (`locale.spec.ts`).

## Out of scope

- Zakres faz P2, P3 i P4 opisany w ## Phases, w tym T15 (D3).

## Must not change

- Po polsku sklep wygląda i działa jak dziś.
- Panel admina po polsku, na starym `t()`, pod polskim providerem panelu (D3).
- `global-error` po polsku.
- Maile, pozycje Stripe i faktura PDF po polsku.
- `proxy.ts` bez zmian.

## Decisions

- D1: Kod już napisany zostaje; ta faza go recenzuje, naprawia znalezione błędy, uzupełnia braki i commituje (decyzja użytkownika 1.1). Odrzucone: cofnięcie niezacommitowanych zmian i zrobienie zadań od nowa.
- D2: Przełącznik języka dostaje opisowy aria-label (decyzja użytkownika 3.1). Odrzucone: zostawić sam widoczny kod języka.
- D3: T15 (strony i komponenty panelu admina na next-intl po polsku) przechodzi do P2 (decyzja użytkownika 2.1). Odrzucone: T15 w P1 teraz.

## Constraints

- Ustalenia fazy P1 z ## Phases obowiązują bez zmian; ta faza je dokańcza.
- Obecne asercje testów komponentów z R2 zostają bez zmian.
- Plan tej fazy wymienia w polu Files każdy plik z nazwy, bez wzorców `*`, bo wzorzec `*.tsx` zamieniał się w `_.tsx` i wstrzymywał zadania.

## Tests

Zachowania komponentów (teksty EN, aria-label) w testach unit (vitest + testing-library), renderowane przez helper `renderWithIntl` z providerem next-intl. Strony z `getTranslations` przez mock `next-intl/server` z `createTranslator`, jak w teście strony koszyka. Weryfikacja końcowa: R7, R10, R11.

## Code

- components/shared/error-report.tsx, components/shared/pagination.tsx, components/shared/product-card.tsx | kod T4 niezacommitowany, bez recenzji | R1, R2.1
- features/cart/components/add-to-cart-form.tsx, cart-item-quantity.tsx, cart-item-row.tsx, features/checkout/components/checkout-form.tsx, checkout-step-bar.tsx, checkout-summary.tsx | kod T7 niezacommitowany, bez recenzji | R1, R2.4
- features/cart/format-variant-attributes.ts | kod T7 niezacommitowany, bez recenzji | R1, R3
- features/orders/components/order-invoice-entry.tsx, order-items.tsx, order-payment-pending.tsx, order-shipping-address.tsx, order-status-history.tsx, order-summary.tsx, orders-empty-state.tsx, orders-list.tsx, retry-payment-button.tsx | kod T8 niezacommitowany, bez recenzji | R1, R2.5
- features/wishlist/components/wishlist-empty-state.tsx, wishlist-heart.tsx, wishlist-list.tsx | kod T9 niezacommitowany, bez recenzji | R1, R2.6
- pliki `.test.tsx`: add-to-cart-form, cart-item-row, checkout-form, checkout-step-bar, checkout-summary, order-invoice-entry, order-payment-pending, order-status-history, orders-empty-state, orders-list, retry-payment-button, product-gallery, wishlist-heart, wishlist-list | zmienione w drzewie, niezacommitowane | R1, R2
- components/form/\*.tsx, components/form/use-error-translator.tsx | kod T5 w commicie c0a8439 bez recenzji | R1, R2.2
- features/auth/components/\*.tsx | kod T6 w commicie c0a8439 bez recenzji | R1, R2.3
- features/products/components/filter-sidebar.tsx, product-gallery.tsx, products-empty-state.tsx, products-sort.tsx | kod T9 w commicie c0a8439 bez recenzji | R1, R2.6
- components/shared/product-image-placeholder.tsx:3,10 | `import { t } from "@/i18n/translate"` i `aria-label={t("products.list.imagePlaceholder")}` | R4
- components/shared/product-card.tsx:46 | renderuje placeholder zdjęcia | R4
- components/layout/locale-switcher.tsx:31 | używa `useRouter` | R9
- components/layout/locale-switcher.tsx:46 | przycisk bez aria-label, nazwą jest widoczny kod „PL”/„EN” | R5
- i18n/pl/common/layout.json, i18n/en/common/layout.json | bez klucza `layout.header.localeSwitcher` | R5, R6
- i18n/keys.test.ts | test zgodności kluczy pl/en | R6
- app/cart/page.test.tsx:22, app/checkout/page.test.tsx:11, app/products/(list)/page.test.tsx:11, app/products/[slug]/page.test.tsx:11 | TS2322 w mocku `next-intl/server`: `getTranslations: async (namespace?: string) => createTranslator({... namespace})`, typ `string | undefined` nie pasuje do `undefined` | R7
- tests/integration/account-wishlist.integration.test.ts:13 | import `metadata` z `@/app/account/wishlist/page`, który T10 zamienił na `generateMetadata` | R7, R8
- tests/integration/account-wishlist.integration.test.ts:166 | `expect(metadata.title).toBe("Lista życzeń | DeskGear")` | R8
- components/layout/header-cart.test.tsx:8-11 | mock `next/navigation` z `usePathname` i `useSearchParams`, bez `useRouter` | R9

## Phases

Ustalenia wspólne dla faz:

- Panel admina tylko po polsku (I17); treści z bazy po polsku w obu językach (I24); poza zakresem waluty inne niż PLN i tłumaczenie treści produktów (I29).
- Teksty EN pisze build po brytyjsku, użytkownik sprawdza w PR (I28).
- Kod języka w ciasteczku `__dg_locale`: „pl” albo „en”.
- „Język żądania” = język z ciasteczka `__dg_locale`, a bez niego wykryty z `Accept-Language` (I25).

### P1 - next-intl w sklepie, teksty sklepu po angielsku, wykrywanie języka i przełącznik

- next-intl zastępuje `t()` w komponentach serwerowych i klienckich, mailach i usługach; klucze te same; po polsku sklep działa jak dziś (I2-I9, I29, I31).
- Każdy `pl.json` poza `admin.json` dostaje `en.json` z pełnym tłumaczeniem, także regulaminu i polityki prywatności (I23).
- Test zgodności kluczy pl/en i typ `en.json` z `pl.json` (I19).
- Brakujący klucz EN pokazuje tekst PL z ostrzeżeniem w konsoli; `t.has` zamiast porównania z kluczem (I21).
- Przełącznik „PL” / „EN” z menu „Polski”/„English” przed `ThemeToggle`, ciasteczko `__dg_locale` na 1 rok, odświeżenie bieżącej strony; brak pod `/admin` (I22).
- Wykrywanie z `Accept-Language` bez zapisu ciasteczka; `proxy.ts` bez zmian (I25).
- `<html lang>` w bieżącym języku; admin po polsku; `global-error.tsx` zostaje „pl” (I26).
- `playwright.config.ts` z ciasteczkiem `pl`, test e2e wykrywania `Accept-Language: en`; testy unit/integracyjne przez helper z providerem PL (I20, I27).
- Odrzucone opcje: admin w EN; tylko test kluczy; brakujący klucz jako sam klucz; przełącznik bez menu; regulamin tylko PL; tłumaczenie wartości atrybutów; zapis wykrytego języka w ciasteczku przez proxy; drugi przebieg testów w EN; amerykański angielski.

### P2 - Klucze składane w locie w języku żądania; panel admina, maile, pozycje Stripe i faktura PDF po polsku na next-intl

- Teksty z kluczy składanych w locie są w języku żądania.
  - nazwy statusów zamówień
  - sekcje regulaminu i polityki prywatności
  - etykiety atrybutów wariantów
  - komunikaty błędów zwracane przez akcje serwerowe
  - etykiety kroków checkoutu i podsumowania zamówienia
- Panel admina jest tylko po polsku bez względu na wybrany język.
  - teksty panelu, także te ze wspólnych kluczy statusów zamówień, etykiet atrybutów i błędów
  - tytuły stron panelu
  - komunikat odmowy wgrania plików („Brak uprawnień do wgrywania plików”)
- Te miejsca biorą teksty z tych samych kluczy co dziś i są zawsze po polsku, identyczne jak dziś, bez względu na język żądania.
  - maile do klienta (temat i treść, także reset hasła)
  - etykiety atrybutów w pozycjach płatności Stripe
  - faktura PDF
- Decyzja: maile (temat i treść, także reset hasła), etykiety atrybutów w pozycjach płatności Stripe i faktura PDF są zawsze po polsku, bez względu na język żądania. Odrzucone: mail z resetem hasła w języku żądania już w tej fazie.
- features/orders/components/order-summary.tsx:11 | `t(labelKey)`
- features/checkout/components/checkout-step-bar.tsx:40 | `t(labelKey)`
- features/admin/components/admin-orders-table.tsx | komponent serwerowy z `t()`
- features/admin/components/dashboard-\* | komponenty serwerowe z `t()`
- features/admin/components/ (admin-nav, admin-order-status-actions, admin-orders-empty-state, admin-orders-filters, admin-product-form, admin-product-images-field, admin-products-empty-state, admin-products-filters) | komponenty klienckie z `t`
- features/admin/components/admin-nav.tsx:44 | `t(labelKey)`
- features/admin/components/admin-product-images-field.tsx:86 | `admin.products.form.${reason}`
- features/admin/components/admin-product-form.tsx:100 | `localeCompare(..., "pl")`
- features/admin/components/admin-product-form.tsx:111 | woła `resolveErrorMessage` w przeglądarce
- features/orders/services/order-confirmation.service.ts:50 | temat maila z `t()`
- features/orders/services/order-status-email.service.ts:44 | temat maila z `t()` (`${orderStatusEmailKey(status)}.subject`)
- features/auth/services/request-password-reset.service.ts:42 | temat maila z `t()`
- features/cart/format-variant-attributes.ts | `t()` na serwerze, w mailach i pozycjach Stripe (`cart.attributes.labels.${key}`)
- lib/email/templates/order-confirmation.tsx, order-status.tsx, reset-password.tsx | szablony maili z `t()`, każdy z `<Html lang="pl">`
- features/orders/components/invoice-pdf-document.tsx | faktura PDF z `t()`
- features/orders/components/invoice-pdf-document.tsx:112 | `t(labelKey)`
- lib/actions/to-action-result.ts:146-158 | `errors.validation.failed` + fieldErrors z JSON zod
- lib/actions/to-action-result.ts:173 | `errors.${AppError.code}` + params
- lib/actions/to-action-result.ts:190 | `errors.unexpected`
- app/admin/(dashboard)/page.tsx:10, app/admin/orders/(list)/page.tsx:19, app/admin/products/(list)/page.tsx:22, app/admin/products/new/page.tsx:13, app/admin/products/[id]/page.tsx:17 | statyczne `export const metadata` z `t()`
- app/admin/orders/[number]/page.tsx:19 | `generateMetadata`
- lib/uploadthing/file-router.ts:28 | „Brak uprawnień do wgrywania plików”

### P3 - Formaty EN, tytuły stron, teksty spoza JSON, komunikaty walidacji i testy nowych zachowań

- Teksty dla klienta zapisane dziś na sztywno po polsku poza plikami tłumaczeń pokazują się w języku żądania. [CHANGED - was: polskie teksty klienta poza JSON]
  - toast z identyfikatorem błędu (przez istniejący klucz `errors.errorId`) w formularzach logowania, rejestracji, przypomnienia i resetu hasła, w zmianie ilości w koszyku oraz na liście życzeń i jej sercu
  - aria-label przycisków logowania przez Google i Facebook („Zaloguj się przez Google/Facebook”)
  - opis strony („DeskGear — sklep z akcesoriami biurkowymi”)
- Rozstrzyganie zależne od tego, czy klucz istnieje, daje w obu językach ten sam wybór co dziś po polsku, mimo zastępowania brakującego klucza EN tekstem PL.
  - kaskada komunikatu błędu walidacji (nadpisanie pola, potem kod z typem pola, potem sam kod, potem tekst zastępczy, potem kod)
  - etykiety atrybutów wariantów
  - formularz produktu w panelu admina
- Komunikaty błędów walidacji i błędów akcji powstają w przeglądarce z kodów i kluczy zwracanych przez serwer i są w bieżącym języku.
- Format kwot zależy od języka, waluta zostaje PLN.
  - EN: format `en-GB` z walutą PLN („PLN 1,234.00”)
  - PL: format bez zmian
- Format dat zależy od języka, strefa zostaje Europe/Warsaw.
  - EN: `dd/MM/yyyy, HH:mm`, a data bez godziny `dd/MM/yyyy`
  - PL: format bez zmian
- Tytuły i opisy stron sklepu są w bieżącym języku. [CHANGED - was: statyczne metadata z `t()` liczone na poziomie modułu i opis na sztywno po polsku]
- Nowe zachowania mają własne testy.
  - przełącznik języka
  - wykrywanie języka
  - format kwot i dat w EN
  - zastępowanie brakującego klucza EN tekstem PL
- Te teksty zostają po polsku (założenie).
  - komunikaty w logach i konsoli
  - powód zmiany statusu zamówienia, bo nie jest pokazywany klientowi
- Decyzja: w EN kwoty `en-GB` z PLN i daty `dd/MM/yyyy`. Odrzucone: format polski w obu językach.
- Decyzja: statyczne `metadata` stron sklepu zamienione na `generateMetadata`, by tytuły szły w bieżącym języku. Odrzucone: tytuły tylko po polsku.
- Testy: zachowania komponentów (przełącznik, teksty EN, format) w testach unit (vitest + testing-library); konfiguracja żądania (ciasteczko, `Accept-Language`) w testach unit/integracyjnych.
- app/layout.tsx:15-18 | statyczne metadata
- app/layout.tsx:17 | opis na sztywno „DeskGear — sklep z akcesoriami biurkowymi”
- features/admin/components/admin-product-form.tsx:231 | polega na tym, że brakujący klucz zwraca sam klucz
- features/auth/components/forgot-password-form.tsx:45, login-form.tsx:48, register-form.tsx:51, reset-password-form.tsx:44 | toast `ID błędu: ${traceId}` powielający klucz `errors.errorId`
- features/auth/components/oauth-buttons.tsx:24,30 | aria-label „Zaloguj się przez Google/Facebook”
- features/cart/components/cart-item-quantity.tsx:29 | woła `resolveErrorMessage` w przeglądarce
- features/cart/components/cart-item-quantity.tsx:36 | toast `ID błędu: ${traceId}`
- features/wishlist/components/wishlist-heart.tsx:63, wishlist-list.tsx:76 | toast `ID błędu: ${traceId}`
- features/cart/format-variant-attributes.ts:17-19 | polega na tym, że brakujący klucz zwraca sam klucz
- app/privacy/page.tsx:17, app/terms/page.tsx:17 | statyczne `export const metadata` z `t()`
- lib/validation/resolve-error-message.ts:14-50 | override pola → `errors.${code}.${fieldType}` → `errors.${code}` → fallback → kod
- lib/validation/resolve-error-message.ts:10 | `t` wstrzykiwane, domyślnie stub tożsamościowy
- lib/validation/resolve-error-message.ts:41-45 | kaskada `t(x) !== x`
- lib/validation/zod-error-map.ts:8-15 | globalna mapa zod ustawia jako message JSON `{code, params}`
- instrumentation.ts:8 | instalacja mapy zod na serwerze
- instrumentation-client.ts:9 | instalacja mapy zod w przeglądarce
- lib/money/format.ts:5 | `formatMoney(value, locale = "pl-PL", currency = "PLN")`, żaden wywołujący nie podaje locale
- lib/date/format.ts:1 | `const LOCALE = "pl-PL"`, strefa Europe/Warsaw, wynik składany ręcznie jako `dd.MM.yyyy[, HH:mm]`; 22 miejsca importują formatMoney/formatDate
- app/account/orders/page.tsx:13, app/account/wishlist/page.tsx:10, app/cart/page.tsx:12, app/checkout/page.tsx:11, app/checkout/[orderNumber]/payment/page.tsx:18, app/checkout/[orderNumber]/thank-you/page.tsx:17 | statyczne `export const metadata` z `t()` na poziomie modułu
- app/account/orders/[orderNumber]/page.tsx:18, app/products/[slug]/page.tsx:15 | `generateMetadata`
- features/orders/services/stripe-webhook.service.ts:16-17 | `OrderStatusChange.reason` po polsku
- tests/setup.unit.ts | setup testów unit bez i18n
- features/auth/services/request-password-reset.service.test.ts:9 | jedyny mock `t`
- auth-card-tabs, auth-header, auth-switch-link, request-password-reset.service, lib/errors/app-error.test.ts, lib/validation/resolve-error-message.test.ts, i18n/translate.test.ts | 7 plików testów importujących `t`

### P4 - Język zamówienia

- Nowa kolumna `Order.locale` zapisuje przy składaniu zamówienia język żądania (także gość); istniejące zamówienia dostają w migracji `locale = "pl"` (założenie).
- Potwierdzenie zamówienia (wysyłane z webhooka Stripe `app/api/webhooks/stripe/route.ts:25`, bez ciasteczka klienta) i mail o zmianie statusu (z akcji admina `features/admin/actions/change-order-status.action.ts:42`) idą w języku zamówienia, z tematem i fakturą PDF w załączniku. Decyzja użytkownika (2.1); odrzucone: dodatkowa kolumna `locale` w User aktualizowana przy zmianie języka.
- Mail z resetem hasła idzie w języku żądania, w którym klient poprosił o reset (`features/auth/actions.ts:102`) (2.1).
- Pobierana faktura (`app/orders/[orderNumber]/invoice/route.ts`) zawsze w języku zamówienia; w EN nazwa pliku `invoice-….pdf` (dziś `faktura-…pdf`, `features/orders/services/invoice.service.ts:11`); notka sprzedawcy z `features/orders/invoice-seller.ts` i `language` PDF (`invoice-pdf-document.tsx:138`, dziś `pl-PL`) w tym języku. Decyzja użytkownika (9.1, 8.1); odrzucone: pobierana faktura w języku bieżącego ciasteczka.
- Sesja Stripe Checkout (`features/orders/services/checkout-session.service.ts:27-48`, dziś bez `locale`) dostaje `locale` „pl” albo „en” z języka zamówienia (9.1).
- Nowy test e2e: checkout gościa po angielsku od dodania do koszyka do strony płatności Stripe (5.1).
- Nowy ADR w `docs/adr/` (ciasteczko bez prefiksu w URL, `Accept-Language`, `Order.locale` dla maili, faktury i Stripe, admin tylko po polsku, zastępowanie brakującego klucza tekstem PL); aktualizacja ARCHITECTURE.md §11.2 do tego, co powstało, i oznaczenie punktu „next-intl + tłumaczenia EN” Fazy 3 (§16) jako zrobionego. Decyzja użytkownika (15.1); odrzucone: bez ADR.
- Dziś: User i Order nie mają kolumny języka (`prisma/schema.prisma`); maile do gości idą na `order.email`.
