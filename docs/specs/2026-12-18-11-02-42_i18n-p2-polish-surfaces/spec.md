# #77 i18n P2 - klucze składane w locie w języku żądania; panel admina, maile, pozycje Stripe i faktura PDF po polsku na next-intl

Etykiety atrybutów w pozycjach zamówienia w języku żądania, a panel admina, maile, pozycje Stripe i faktura PDF zawsze po polsku, bez starego `t()`. Poprzednia faza: 2026-12-17-15-31-13_i18n-p1-finish.

## Goal

Klient z językiem „en” widzi w pozycjach zamówienia polskie etykiety atrybutów wariantu obok angielskiego nagłówka, ilości i ceny. Panel admina, maile, pozycje Stripe i faktura PDF nadal biorą teksty ze starego `t()`, a nie z next-intl: to 28 plików produkcyjnych. Te miejsca mają pozostać po polsku także wtedy, gdy żądanie jest po angielsku.

## Requirements

- R1: Etykiety atrybutów wariantu oraz „Tak”/„Nie” w pozycjach zamówienia są w języku żądania. [CHANGED - was: zawsze po polsku]
  - R1.1: strona szczegółów zamówienia klienta
  - R1.2: strona płatności
  - R1.3: strona podziękowania
- R2: Atrybut wariantu bez etykiety w tłumaczeniach pokazuje się pod własną nazwą klucza, jak dziś.
- R3: Wszystkie teksty panelu admina są po polsku bez względu na ciasteczko `__dg_locale` i `Accept-Language`, a teksty i klucze są identyczne jak dziś.
  - R3.1: własne teksty panelu
  - R3.2: statusy zamówień (`orders.statuses.*`)
  - R3.3: etykiety atrybutów (`cart.attributes.*`), także w pozycjach zamówienia na stronie szczegółów zamówienia w panelu
  - R3.4: błędy (`errors.*`)
  - R3.5: szczegóły zamówienia (`orders.details.*`)
- R4: Tytuł strony panelu jest po polsku bez względu na język żądania.
  - R4.1: pulpit
  - R4.2: lista zamówień
  - R4.3: szczegóły zamówienia
  - R4.4: lista produktów
  - R4.5: formularz nowego produktu
  - R4.6: edycja produktu
- R5: Kontener panelu admina ma `lang="pl"`, więc czytnik ekranu nie czyta polskiego tekstu panelu po angielsku. [CHANGED - was: przy „en” polski tekst panelu stoi pod `<html lang="en">`]
- R6: Teksty mają te same klucze i treść identyczną jak dziś i są zawsze po polsku, bez względu na język żądania.
  - R6.1: temat maila z potwierdzeniem zamówienia
  - R6.2: temat maila o zmianie statusu zamówienia
  - R6.3: temat maila z resetem hasła
  - R6.4: treść maila z potwierdzeniem zamówienia, razem z adresem
  - R6.5: treść maila o zmianie statusu zamówienia, razem z adresem
  - R6.6: treść maila z resetem hasła
  - R6.7: etykiety atrybutów w pozycjach płatności Stripe
  - R6.8: faktura PDF
- R7: Nowy tłumacz (D4) dla brakującego klucza zwraca sam klucz, jak dziś `t()`.
- R8: Moduł ze starym `t()` nie istnieje i żaden plik nie importuje `@/i18n/translate`. [REMOVES - reason: plik i jego testy byłyby używane już tylko w testach]
- R9: ARCHITECTURE.md §11.2 opisuje nowego tłumacza. [CHANGED - was: „`getTranslations()` (serwerowe, maile, serwisy)”]
  - R9.1: maile
  - R9.2: serwisy
  - R9.3: PDF
  - R9.4: serwerowa część panelu admina
- R10: Nowy test Playwright, w którym admin z ciasteczkiem `__dg_locale=en` wczytuje strony panelu od zera, sprawdza na każdej polski tytuł karty i polskie teksty, także nazwy statusów zamówień. Test używa konta admina z seeda, nie składa zamówienia i nie wymaga Stripe.
  - R10.1: pulpit
  - R10.2: lista zamówień
  - R10.3: szczegóły zamówienia z seeda (numery `ORD-000000`)
  - R10.4: lista produktów
  - R10.5: formularz nowego produktu

## Out of scope

- Nagłówek i stopka sklepu nad panelem, `<html lang>` i strona 404 (D3).
- Komunikat „Brak uprawnień do wgrywania plików”: jest już zawsze po polsku i nie trafia na ekran, panel pokazuje `admin.products.form.imagesUploadError`.
- Panel admina po angielsku nie powstaje.
- P3: formaty EN, tytuły stron sklepu poza już zrobionymi, teksty na sztywno poza JSON.
- P4: mail z resetem hasła w języku żądania, język zamówienia i `Order.locale`.

## Must not change

- Te teksty sklepu są już w języku żądania i takie zostają: nazwy statusów zamówień u klienta, regulamin i polityka prywatności z tytułami, kroki checkoutu, podsumowanie zamówienia, etykiety atrybutów w koszyku i checkoucie, błędy akcji serwerowych i błędy walidacji w sklepie.
- Pozostałe wartości atrybutów wariantu pochodzą z bazy i zostają po polsku w obu językach.
- Formularz produktu w panelu działa dalej: wybór etykiety zależny od istnienia klucza (opiera się na R7), sortowanie według polskiego alfabetu (`localeCompare` z „pl”), komunikaty walidacji z nadpisaniami pól i komunikat błędu w polu kategorii (`resolveErrorMessage` w `CategoryField`).
- Ta sama faktura daje te same bajty przy każdym renderowaniu, a załącznik maila jest równy pobieranemu plikowi.
- Szablony maili zachowują `<Html lang="pl">`.

## Decisions

- D1: Komponenty klienckie panelu biorą teksty z `useTranslations()` i polskiego providera, który jest już w layoucie panelu.
- D2: Strony i komponenty serwerowe panelu oraz dane pulpitu (etykiety atrybutów) biorą teksty z tłumacza z D4 z językiem „pl”.
- D3: Nagłówek i stopka sklepu nad panelem, `<html lang>` i strona 404 zostają w języku żądania. Odrzucone: cały obszar `/admin` po polsku razem z nagłówkiem, stopką, `<html lang>` i 404.
- D4: Jedna synchroniczna funkcja w `i18n/`, oparta na `createTranslator` z next-intl, przyjmuje język („pl” albo „en”) i zwraca tłumacza; działa też poza żądaniem. W tej fazie wszystkie wywołania podają „pl”; język zamówienia dostanie w P4. Odrzucone: `getTranslations({ locale: "pl" })`, bo szablony maili i PDF musiałyby dostać tłumacza w parametrze, a testy serwisów i stron wymagałyby mocka `next-intl/server`.
- D5: Stary moduł z `t()` zostaje usunięty (R8). Odrzucone: zostawienie pliku i jego testów.
- D6: Polski panel przy „en” sprawdza test Playwright (R10). Odrzucone: tylko Vitest, bo w P1 panel pokazywał angielskie teksty mimo zielonych testów Vitest, które renderują strony w providerze ustawionym na „pl”.
- D7: `formatVariantAttributes` traci domyślnego tłumacza (dziś `translate: Translate = t`), więc każde wywołanie podaje go jawnie. Założenie, nie wiąże budowy. [agent]
- D8: Poprawione są dwa nieaktualne komentarze: o polskiej nazwie statusu w historii statusów zamówienia, choć nazwa idzie w języku żądania, i przykład z panelem admina przy `requestLocale` w konfiguracji żądania, z którego panel nie korzysta. Założenie, nie wiąże budowy. [agent]

## Constraints

- `OrderItems` w sklepie działa na serwerze, więc nie może wołać hooka `useErrorTranslator`, który jest w pliku "use client". `OrderItems` nie ma dyrektywy, korzysta z `useTranslations()` i jest używany także w klienckiej części panelu.
- `getTranslations()` i `useTranslations()` bez języka w komponencie serwerowym panelu czytają język żądania, więc przy „en” dałyby angielskie teksty ze wspólnych kluczy. `setRequestLocale("pl")` nie wystarcza, bo root layout woła wcześniej `getLocale()`.
- Szablony maili i PDF zostają synchroniczne: serwisy wołają szablon jak zwykłą funkcję, a zagnieżdżone komponenty renderują się później w Resend i react-pdf.

## Tests

Panel przy „en” jest sprawdzany w przeglądarce, w Playwright (R10). Pozostałe wymagania są widoczne w testach Vitest komponentów, stron i serwisów oraz w testach integracyjnych.

- Test `OrderItems` „atrybuty wariantu zostają po polsku” zmienia się na zachowanie z R1.
- Obecne polskie asercje testów panelu, maili, Stripe i PDF zostają bez zmian. Testy komponentów klienckich panelu, które dziś renderują bez providera, dostają polski provider.
- Testy importujące lub mockujące dziś `t` przechodzą na nowego tłumacza bez zmiany oczekiwanych tekstów.
- 7 testów samego `t()` znika, a 6 testów konfiguracji żądania przechodzi do osobnego pliku `request.test.ts` w `i18n/`.
- Testy integracyjne, które uruchamiają maile bez mocka, przechodzą dalej.

## Code

- features/orders/components/order-items.tsx:16 | woła `formatVariantAttributes(item.attributes)` bez tłumacza, więc etykiety są zawsze po polsku; bez dyrektywy, korzysta z `useTranslations()` | R1, R3
- app/account/orders/[orderNumber]/page.tsx:68 | renderuje `OrderItems` jako komponent serwerowy | R1
- app/checkout/[orderNumber]/payment/page.tsx:88 | renderuje `OrderItems` jako komponent serwerowy | R1
- app/checkout/[orderNumber]/thank-you/page.tsx:68 | renderuje `OrderItems` jako komponent serwerowy | R1
- app/admin/orders/[number]/page.tsx:83 | pokazuje `OrderItems` przez kliencki plik admin-order-sections.tsx | R3
- features/admin/components/admin-order-sections.tsx | kliencki plik, przez który panel renderuje `OrderItems` | R3
- features/orders/components/order-items.test.tsx:50-71 | test „atrybuty wariantu zostają po polsku” | R1
- features/cart/format-variant-attributes.ts | atrybut bez etykiety pod własną nazwą klucza; domyślny tłumacz `translate: Translate = t` | R1, R2, R3, R6
- i18n/en/cart/cart.json:31-52 | etykiety EN atrybutów już istnieją | R1
- components/form/use-error-translator.tsx:1 | `useErrorTranslator` w pliku "use client" | R1
- app/account/orders/[orderNumber]/page.tsx:56 | nazwa statusu zamówienia już w języku żądania, bez zmian | R1
- app/checkout/[orderNumber]/thank-you/page.tsx:56 | nazwa statusu zamówienia już w języku żądania, bez zmian | R1
- features/orders/components/orders-list.tsx:51 | nazwa statusu zamówienia już w języku żądania, bez zmian | R1
- features/orders/components/order-status-history.tsx:28 | nazwa statusu zamówienia już w języku żądania, bez zmian | R1
- features/orders/components/order-status-history.tsx:8 | nieaktualny komentarz o polskiej nazwie statusu (D8) | R1
- app/terms/page.tsx:17-34 | regulamin z tytułem już w języku żądania, bez zmian | R1
- app/privacy/page.tsx:17-34 | polityka prywatności z tytułem już w języku żądania, bez zmian | R1
- checkout-step-bar.tsx:42 | kroki checkoutu już w języku żądania, bez zmian | R1
- checkout-form.tsx:32,223 | kroki checkoutu już w języku żądania, bez zmian | R1
- order-summary.tsx:12,22 | podsumowanie zamówienia już w języku żądania, bez zmian | R1
- cart-item-row.tsx:31 | etykiety atrybutów w koszyku już w języku żądania, bez zmian | R1
- checkout-summary.tsx:79 | etykiety atrybutów w checkoucie już w języku żądania, bez zmian | R1
- app/admin/(dashboard)/page.tsx:10 | statyczne `metadata` z `t()` na poziomie modułu | R3, R4
- app/admin/orders/(list)/page.tsx:19 | statyczne `metadata` z `t()` na poziomie modułu | R3, R4
- app/admin/products/(list)/page.tsx:22 | statyczne `metadata` z `t()` na poziomie modułu | R3, R4
- app/admin/products/new/page.tsx:13 | statyczne `metadata` z `t()` na poziomie modułu | R3, R4
- app/admin/products/[id]/page.tsx:17 | statyczne `metadata` z `t()` na poziomie modułu | R3, R4
- app/admin/orders/[number]/page.tsx:21 | `generateMetadata` | R3, R4
- app/admin/layout.tsx:36 | `<NextIntlClientProvider locale="pl" messages={messages}>`; kontener panelu bez `lang="pl"` | R3, R5
- features/admin/components/ (admin-nav, admin-order-status-actions, admin-orders-empty-state, admin-orders-filters, admin-product-form, admin-product-images-field, admin-products-empty-state, admin-products-filters) | komponenty klienckie ze starym `t()` | R3, R8
- features/admin/components/ (admin-order-status-history, admin-orders-table, admin-products-table, dashboard-low-stock, dashboard-order-tiles, dashboard-status-tiles) | komponenty serwerowe ze starym `t()` | R3, R8
- features/admin/dashboard.data.ts:42 | etykiety atrybutów | R3
- features/admin/components/admin-product-form.tsx:231 | wybór etykiety zależny od istnienia klucza, brakujący klucz zwraca sam klucz | R3, R7
- features/admin/components/admin-product-form.tsx:100 | sortowanie `localeCompare(..., "pl")` | R3
- features/admin/components/admin-product-form.tsx:111-116 | `resolveErrorMessage` w `CategoryField` | R3
- lib/uploadthing/file-router.ts:28 | komunikat „Brak uprawnień do wgrywania plików”, zawsze po polsku, nie trafia na ekran, bez zmian | R3
- features/orders/services/order-confirmation.service.ts:50 | temat maila | R6
- features/orders/services/order-status-email.service.ts:44 | temat maila | R6
- features/auth/services/request-password-reset.service.ts:42 | temat maila | R6
- lib/email/templates/order-confirmation.tsx:34 | treść maila z eksportowanym `Address` | R6
- lib/email/templates/order-status.tsx:17 | treść maila, używa `Address` z order-confirmation.tsx | R6
- lib/email/templates/reset-password.tsx | treść maila | R6
- features/orders/services/checkout-session.service.ts:36 | etykiety atrybutów w pozycjach płatności Stripe | R6
- features/orders/components/invoice-pdf-document.tsx:109-126 | teksty faktury PDF | R6
- features/orders/CLAUDE.md:7,15 | zasada: te same bajty faktury przy każdym renderowaniu, załącznik równy pobieranemu plikowi | R6
- i18n/translate.ts | stare `t()` | R7, R8
- i18n/translate.test.ts | 7 testów samego `t()` i 6 testów i18n/request.ts | R8
- i18n/request.ts | nieaktualny przykład z panelem admina w komentarzu przy `requestLocale` (D8) | R3
- features/auth/components/auth-card-tabs.test.tsx | importuje `t` | R8
- features/auth/components/auth-header.test.tsx | importuje `t` | R8
- features/auth/components/auth-switch-link.test.tsx | importuje `t` | R8
- lib/errors/app-error.test.ts | importuje `t` | R8
- lib/validation/resolve-error-message.test.ts | importuje `t` | R8
- tests/integration/password-reset-new-password.integration.test.ts:17 | importuje `t` | R8
- features/auth/services/request-password-reset.service.test.ts:9 | mock `t` | R8
- ARCHITECTURE.md:2102 | §11.2: „`getTranslations()` (serwerowe, maile, serwisy)” | R9
- tests/e2e/admin-products.spec.ts | test e2e z kontem admina z seeda | R10
- prisma/seed.ts:488 | numery zamówień `ORD-000000` | R10
- tests/integration/order-confirmation.integration.test.ts | uruchamia maile bez mocka | R6
- tests/integration/order-status-email.integration.test.ts | uruchamia maile bez mocka | R6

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
