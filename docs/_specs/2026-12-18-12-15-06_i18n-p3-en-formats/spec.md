# #77 i18n P3 - formaty EN, opis strony, reszta polskich tekstów spoza JSON, testy nowych zachowań

Kwoty, daty, opis strony i nazwy dla czytnika ekranu idą w języku żądania; panel admina, mail z potwierdzeniem i faktura PDF zostają po polsku.

## Goal

Klient z językiem „en” widzi kwoty i daty w polskim formacie („from 249,00 zł”, „01.07.2026, 12:05”), na liście produktów obok filtra cen już w formacie „PLN 250 – 500”. Czytnik ekranu czyta mu po polsku nazwy przycisków logowania przez Google i Facebook, a opis strony jest zawsze polski.

## Requirements

- R1: W „en” kwota ma format `en-GB` z walutą PLN, np. „PLN 1,234.00”, z twardą spacją (U+00A0) po „PLN”; zero to „PLN 0.00”. [CHANGED - was: polski format, np. „249,00 zł”]
- R2: W „en” data ma format `dd/MM/yyyy`, a data z godziną `dd/MM/yyyy, HH:mm`, z godzinami 00:00-23:59 (północ to 00:00). [CHANGED - was: polski format, np. „01.07.2026, 12:05”]
- R3: W „pl” formaty kwot i dat są bez zmian, a w obu językach waluta to zawsze PLN i strefa zawsze Europe/Warsaw.
- R4: Sklep pokazuje kwoty i daty w formacie języka żądania. [CHANGED - was: polski format w obu językach]
  - R4.1: lista produktów
  - R4.2: strona produktu
  - R4.3: koszyk, także jego pozycje
  - R4.4: podsumowanie checkoutu
  - R4.5: pozycje i podsumowanie zamówienia na stronie płatności
  - R4.6: pozycje i podsumowanie zamówienia na stronie podziękowania
  - R4.7: pozycje i podsumowanie zamówienia na stronie szczegółów zamówienia
  - R4.8: lista zamówień
  - R4.9: data na stronie szczegółów zamówienia
  - R4.10: historia statusów zamówienia
  - R4.11: lista życzeń
- R5: Kwoty i daty mają polski format i wyglądają identycznie jak dziś, bez względu na język żądania.
  - R5.1: szczegóły zamówienia w panelu admina
  - R5.2: historia statusów zamówienia w panelu admina
  - R5.3: tabela zamówień w panelu admina
  - R5.4: tabela produktów w panelu admina
  - R5.5: pozycje i podsumowanie zamówienia (`OrderItems` i `OrderSummary`, wspólne ze sklepem) w panelu admina
  - R5.6: mail z potwierdzeniem zamówienia
  - R5.7: faktura PDF
- R6: Ta sama faktura PDF daje dalej te same bajty.
- R7: Nazwa (aria-label) przycisku logowania przez zewnętrznego dostawcę jest w języku żądania, w formularzach, które go używają (logowanie i rejestracja). [CHANGED - was: po polsku w obu językach]
  - R7.1: Google: w „en” „Sign in with Google”, w „pl” jak dziś „Zaloguj się przez Google”
  - R7.2: Facebook: w „en” „Sign in with Facebook”, w „pl” jak dziś „Zaloguj się przez Facebook”
- R8: Opis strony jest w języku żądania i pochodzi z plików tłumaczeń. [CHANGED - was: statyczny opis, zawsze polski]
  - R8.1: „pl”: treść dokładnie jak dziś
  - R8.2: „en”: „DeskGear: desk accessories shop”
- R9: Opis z R8 dziedziczą wszystkie strony poza stroną produktu, która zachowuje swój opis z bazy, i panelem admina (R10).
- R10: Strony panelu admina mają opis zawsze po polsku, o tej samej treści co dziś, bez względu na język żądania.
- R11: Obszar powiadomień (toasty) ma nazwę dla czytnika ekranu w języku żądania, także pod `/admin`, bo obszar jest poza providerem panelu. [CHANGED - was: domyślne angielskie „Notifications” z biblioteki sonner w obu językach]
  - R11.1: „pl”: „Powiadomienia”
  - R11.2: „en”: „Notifications”
- R12: Zawartość elementu renderowanego przez portal ma atrybut `lang` z języka najbliższego providera next-intl: w panelu admina „pl”, w sklepie język żądania. [CHANGED - was: renderuje się w `<body>`, poza kontenerem `lang="pl"`, więc przy „en” polski tekst w panelu stoi pod `<html lang="en">`]
  - R12.1: okno potwierdzenia
  - R12.2: lista rozwijana
- R13: Opisy w repozytorium zgadzają się z obecnym stanem i18n.
  - R13.1: dokument architektury nie wymienia usuniętego tłumacza, tylko obecny
  - R13.2: tytuł testu konfiguracji żądania nie wskazuje panelu admina jako użytkownika `requestLocale`
  - R13.3: komentarz przy rozstrzyganiu komunikatów walidacji nie mówi, że i18n jeszcze nie istnieje

## Out of scope

- Tytuły stron wymienionych w D4.
- Opisy zdjęć i treści produktów z bazy, logi i konsola oraz powód zmiany statusu zamówienia: zostają po polsku w obu językach.
- Język zamówienia w mailach, fakturze PDF i sesji Stripe: P4.

## Must not change

- Tytuł główny „DeskGear” w obu językach.
- Toasty z identyfikatorem błędu przez `errors.errorId`.
- Kaskada komunikatów walidacji i tłumacz zwracający klucz, etykiety atrybutów, formularz produktu w panelu.
- Błędy akcji budowane w przeglądarce z kodów.
- Tytuły w języku żądania (`generateMetadata`) na stronach: lista zamówień, szczegóły zamówienia, lista życzeń, koszyk, checkout, płatność, podziękowanie, regulamin, polityka prywatności, produkt.
- Istniejące testy przełącznika języka, wykrywania języka i zastępowania brakującego klucza EN tekstem PL.

## Decisions

- D1: `formatMoney`, `formatDate` i `formatDateTime` mają wymagany parametr języka „pl” albo „en” (typ `Locale`), bez wartości domyślnej; pominięcie wykrywa `tsc`. Odrzucone: domyślne „pl”, bo pominięty język po cichu daje polski format.
- D2: Formatowanie zostaje w tych funkcjach. Odrzucone: `useFormatter`/`getFormatter` z next-intl, bo mail, PDF i serwerowa część panelu i tak potrzebują osobnego rozwiązania.
- D3: Layout panelu admina ustawia własny opis (R10). Odrzucone: panel dziedziczy opis w języku żądania.
- D4: Strona główna, lista produktów, logowanie, rejestracja, przypomnienie hasła, reset hasła i 404 zostają z tytułem „DeskGear”. Odrzucone: własne tytuły tych 7 stron.
- D5: Elementy w portalach dostają własny `lang` (R12). Odrzucone: bez zmian.
- D6: Strony serwerowe sklepu biorą język z `getLocale()`, a komponenty z `useLocale()`; to założenie, nie wiąże budowy. [agent]

## Constraints

- W serwerowym kodzie panelu admina `getLocale()` zwróciłoby język żądania, więc nie daje polskiego formatu z R5. `OrderItems` i `OrderSummary` panel renderuje przez komponent kliencki pod polskim providerem, gdzie `useLocale()` zwraca „pl”.

## Tests

Nowe testy unit (vitest + testing-library) obejmują: format kwot i dat w „en” (R1, R2), aria-labele OAuth w obu językach (R7), opis strony w obu językach i polski opis panelu (R8, R10), nazwę obszaru powiadomień w obu językach (R11) oraz `lang` okna potwierdzenia i listy rozwijanej (R12). Testy komponentów używają `renderWithIntl`.

Trzy istniejące testy w „en” oczekują dziś polskich kwot i przechodzą na format z R1 (miejsca w Code). Wszystkie polskie asercje (unit, integracyjne, e2e) zostają bez zmian.

Dziewięć plików testów mockuje `next-intl/server` tylko z `getTranslations`; strona, która zacznie wołać `getLocale()`, wymaga go w mocku (miejsca w Code).

## Code

- lib/money/format.ts:5 | `formatMoney(value, locale = "pl-PL", currency = "PLN")`, języka nikt nie podaje | R1, R3
- lib/date/format.ts | `formatDate` i `formatDateTime`, `const LOCALE = "pl-PL"` na stałe | R2, R3
- i18n/locale.ts | typ `Locale` | R1, R2, R3
- components/shared/product-card.tsx:64 | lista produktów, format polski w obu językach | R4
- app/products/[slug]/page.tsx:58 | strona produktu, format polski w obu językach | R4
- app/cart/page.tsx:44 | koszyk, format polski w obu językach | R4
- features/cart/components/cart-item-row.tsx:95,127 | pozycja koszyka, format polski w obu językach | R4
- features/checkout/components/checkout-summary.tsx:90-113 | podsumowanie checkoutu, format polski w obu językach | R4
- features/orders/components/order-items.tsx:35 | `OrderItems`, wspólne dla sklepu i panelu, format polski w obu językach | R4, R5
- features/orders/components/order-summary.tsx:19-30 | `OrderSummary`, wspólne dla sklepu i panelu, format polski w obu językach | R4, R5
- features/orders/components/orders-list.tsx:48,54 | lista zamówień, format polski w obu językach | R4
- app/account/orders/[orderNumber]/page.tsx:53 | data w szczegółach zamówienia, format polski w obu językach | R4
- features/orders/components/order-status-history.tsx:31 | historia statusów, format polski w obu językach | R4
- features/wishlist/components/wishlist-list.tsx:98 | lista życzeń, format polski w obu językach | R4
- app/admin/orders/[number]/page.tsx:55 | szczegóły zamówienia w panelu, format polski | R5
- features/admin/components/admin-order-status-history.tsx:31 | historia statusów w panelu, format polski | R5
- features/admin/components/admin-orders-table.tsx:58,61 | tabela zamówień w panelu, format polski | R5
- features/admin/components/admin-products-table.tsx:125,136 | tabela produktów w panelu, format polski | R5
- features/admin/components/admin-order-sections.tsx | kliencki komponent panelu, renderuje `OrderItems` i `OrderSummary` pod polskim providerem | R5
- lib/email/templates/order-confirmation.tsx:82-122 | mail z potwierdzeniem zamówienia, format polski | R5
- features/orders/components/invoice-pdf-document.tsx:148-271 | faktura PDF, format polski | R5, R6
- features/auth/components/oauth-buttons.tsx:25,31 | polskie aria-labele na stałe; komponent już woła `useTranslations()`, klucze jeszcze nie istnieją | R7
- app/layout.tsx:17-20 | statyczne `metadata` z polskim opisem | R8, R9
- app/admin/layout.tsx | polski provider panelu, bez własnego opisu | R5, R10
- components/ui/sonner.tsx | obszar powiadomień z domyślną nazwą „Notifications” (parametr `containerAriaLabel`) | R11
- app/layout.tsx:47 | jedyny obszar powiadomień, poza providerem panelu | R11
- components/ui/alert-dialog.tsx:47 | okno potwierdzenia renderowane przez portal w `<body>` | R12
- components/ui/select.tsx:61 | lista rozwijana renderowana przez portal w `<body>` | R12
- ARCHITECTURE.md:440 | wymienia usunięty `translate.ts`; ma wymieniać tylko `i18n/translator.ts` | R13
- i18n/request.test.ts:107 | tytuł testu wskazuje panel admina jako użytkownika `requestLocale` | R13
- lib/validation/resolve-error-message.ts:8 | komentarz mówi, że i18n jeszcze nie istnieje | R13
- components/shared/product-card.test.tsx:177 | test w „en” oczekuje polskiej kwoty | R1, R4
- features/checkout/components/checkout-summary.test.tsx:95 | test w „en” oczekuje polskiej kwoty | R1, R4
- features/orders/components/order-items.test.tsx:69 | test w „en” oczekuje polskiej kwoty | R1, R4
- app/cart/page.test.tsx:14 | mock `next-intl/server` tylko z `getTranslations` | R4
- app/checkout/page.test.tsx:6 | mock `next-intl/server` tylko z `getTranslations` | R4
- app/products/(list)/page.test.tsx:6 | mock `next-intl/server` tylko z `getTranslations` | R4
- app/products/[slug]/page.test.tsx:6 | mock `next-intl/server` tylko z `getTranslations` | R4
- tests/integration/account-order-details:27 | mock `next-intl/server` tylko z `getTranslations` | R4
- tests/integration/account-orders:16 | mock `next-intl/server` tylko z `getTranslations` | R4
- tests/integration/account-wishlist:16 | mock `next-intl/server` tylko z `getTranslations` | R4
- tests/integration/checkout-payment-page:45 | mock `next-intl/server` tylko z `getTranslations` | R4
- tests/integration/checkout-thank-you:32 | mock `next-intl/server` tylko z `getTranslations` | R4
- tests/intl.tsx | `renderWithIntl` dla testów komponentów | R4, R7, R11, R12
- components/form/use-error-translator.tsx:19 | tłumacz zwracający klucz, już działa, bez zmian | R13
- components/layout/locale-switcher.test.tsx | testy przełącznika języka, już istnieją | R4
- i18n/locale.test.ts | testy wykrywania języka, już istnieją | R4, R8
- i18n/request.test.ts | testy wykrywania języka, już istnieją | R4, R8
- tests/e2e/locale.spec.ts | testy wykrywania języka, już istnieją | R4, R8
- i18n/request.test.ts:60 | test zastępowania brakującego klucza EN tekstem PL, już istnieje | R7, R8, R11

## Phases

Ustalenia wspólne dla faz:

- Panel admina tylko po polsku (I17); treści z bazy po polsku w obu językach (I24); poza zakresem waluty inne niż PLN i tłumaczenie treści produktów (I29).
- Teksty EN pisze build po brytyjsku, użytkownik sprawdza w PR (I28).
- Kod języka w ciasteczku `__dg_locale`: „pl” albo „en”.
- „Język żądania” = język z ciasteczka `__dg_locale`, a bez niego wykryty z `Accept-Language` (I25).

### P1 - next-intl w sklepie, teksty sklepu po angielsku, wykrywanie języka i przełącznik (built)

- next-intl zastępuje `t()` w komponentach serwerowych i klienckich, mailach i usługach; klucze te same; po polsku sklep działa jak dziś (I2-I9, I29, I31).
- Każdy `pl.json` poza `admin.json` dostaje `en.json` z pełnym tłumaczeniem, także regulaminu i polityki prywatności (I23).
- Test zgodności kluczy pl/en i typ `en.json` z `pl.json` (I19).
- Brakujący klucz EN pokazuje tekst PL z ostrzeżeniem w konsoli; `t.has` zamiast porównania z kluczem (I21).
- Przełącznik „PL” / „EN” z menu „Polski”/„English” przed `ThemeToggle`, ciasteczko `__dg_locale` na 1 rok, odświeżenie bieżącej strony; brak pod `/admin` (I22).
- Wykrywanie z `Accept-Language` bez zapisu ciasteczka; `proxy.ts` bez zmian (I25).
- `<html lang>` w bieżącym języku; admin po polsku; `global-error.tsx` zostaje „pl” (I26).
- `playwright.config.ts` z ciasteczkiem `pl`, test e2e wykrywania `Accept-Language: en`; testy unit/integracyjne przez helper z providerem PL (I20, I27).
- Odrzucone opcje: admin w EN; tylko test kluczy; brakujący klucz jako sam klucz; przełącznik bez menu; regulamin tylko PL; tłumaczenie wartości atrybutów; zapis wykrytego języka w ciasteczku przez proxy; drugi przebieg testów w EN; amerykański angielski.

### P2 - Klucze składane w locie w języku żądania; panel admina, maile, pozycje Stripe i faktura PDF po polsku na next-intl (built)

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
