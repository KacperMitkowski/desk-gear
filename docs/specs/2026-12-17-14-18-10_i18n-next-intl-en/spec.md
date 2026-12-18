# #77 i18n: sklep po angielsku z przełącznikiem języka (P1)

Sklep dostępny po polsku i po angielsku, z przełącznikiem języka w nagłówku i wykrywaniem języka przeglądarki.

## Goal

Sklep jest dziś tylko po polsku, więc klient anglojęzyczny nie zrobi w nim zakupów (issue #77, ARCHITECTURE.md §11.2, §16 Faza 3). Problem ma każdy anglojęzyczny klient sklepu, gość i zalogowany. Bez wersji angielskiej sklep traci tę grupę klientów.

## Requirements

- R1: Teksty interfejsu sklepu pokazują się w języku żądania (R2), polskim albo angielskim.
  - R1.1: strony i layouty sklepu
  - R1.2: komponenty serwerowe (nagłówek, stopka, karta produktu, paginacja, zamówienia, koszyk, checkout)
  - R1.3: komponenty klienckie (formularze, nagłówek, koszyk, checkout, produkty, lista życzeń, logowanie i rejestracja, przełącznik motywu, zgłoszenie błędu)
  - R1.4: strony błędów sklepu, poza stroną błędu globalnego (R11)
- R2: Język żądania wynika z ciasteczka języka (Contracts), a bez niego z nagłówka `Accept-Language` przy każdym żądaniu.
  - R2.1: ciasteczko „pl” albo „en”: ten język
  - R2.2: brak ciasteczka: wygrywa ten z „pl” i „en” (także z regionem, np. „en-US”, „pl-PL”), który ma wyższą wagę `q`
  - R2.3: brak ciasteczka i brak „pl” oraz „en” w `Accept-Language`: polski
  - R2.4: ciasteczko z wartością inną niż „pl”/„en”: jak brak ciasteczka
- R3: Wykrycie języka z `Accept-Language` niczego nie zapisuje; ciasteczko języka ustawia tylko przełącznik (R5).
- R4: W nagłówku, przed przełącznikiem motywu, stoi przycisk z kodem bieżącego języka („PL” / „EN”); otwiera menu z dwiema pozycjami: „Polski” i „English”.
- R5: Wybór pozycji menu z R4 zapisuje ciasteczko języka i odświeża bieżącą stronę pod tym samym adresem; wybór przetrwa przeładowanie i nową sesję.
- R6: Pod `/admin` przycisku z R4 nie ma.
- R7: Język nie występuje w adresie URL: adresy stron są takie jak dziś, bez prefiksu języka.
- R8: Każdy polski plik tłumaczeń poza tłumaczeniami panelu admina ma angielski odpowiednik z pełnym tłumaczeniem i tymi samymi kluczami, także regulamin i polityka prywatności.
- R9: Gdy brakuje klucza w tłumaczeniu angielskim, pokazuje się polski tekst tego klucza, a w konsoli zapisuje się ostrzeżenie. [CHANGED - was: brakujący klucz zwraca sam klucz]
- R10: Klucz brakujący w obu językach daje sam klucz, jak dziś.
- R11: `<html lang>` ma język, w którym strona pokazuje teksty.
  - R11.1: strony sklepu: bieżący język („pl” albo „en”)
  - R11.2: strona błędu globalnego, która nie ma providera ani języka z serwera: zawsze „pl”, a jej teksty zawsze po polsku (D12)
- R12: Test jednostkowy porównuje zbiory kluczy każdej pary polskiego i angielskiego pliku tłumaczeń (bez tłumaczeń panelu admina) i pada przy kluczu, którego brakuje w jednym z nich; działa w `npm test`, więc w hooku pre-push i w CI.
- R13: Typ angielskiego pliku tłumaczeń jest wywnioskowany z polskiego, więc brakujący klucz łapie też `tsc`.
- R14: Konfiguracja Playwright ustawia ciasteczko języka na „pl” dla wszystkich testów, więc obecne testy e2e działają bez zmian.
- R15: Test e2e: przeglądarka z `Accept-Language: en` dostaje sklep po angielsku przy pierwszej wizycie.

## Out of scope

- Tłumaczenie treści produktów i waluty inne niż PLN.
- Treści z bazy zostają po polsku w obu językach: nazwy i opisy produktów oraz kategorii, wartości atrybutów wariantów (np. kolor „Czarny”), teksty alternatywne zdjęć (seed `Zdjęcie główne — produkt …`, admin `${name}, zdjęcie ${n}`), zapisane w zamówieniach nazwy i atrybuty. Tłumaczone są tylko etykiety atrybutów.
- Panel admina w EN.

## Must not change

- Po polsku sklep wygląda i działa identycznie: te same klucze, teksty i formaty.
- Obecne testy unit, integracyjne i e2e przechodzą bez zmiany asercji; zmieniają się tylko importy i renderowanie tam, gdzie wymaga tego nowe API.
- Ścieżki i logika `proxy.ts` (D9).

## Decisions

- D1: next-intl zastępuje obecny `t()` w komponentach serwerowych i klienckich, mailach i usługach; klucze zostają te same; język w ciasteczku, bez prefiksu w URL (decyzja z issue #77).
- D2: Panel admina zostaje tylko po polsku; tłumaczenia panelu admina nie dostają odpowiednika EN. Odrzucone: panel admina też w EN.
- D3: Zgodność kluczy pilnują i test jednostkowy (R12), i typ (R13). Odrzucone: tylko test.
- D4: Playwright z ciasteczkiem „pl” plus jeden nowy test wykrywania (R14, R15). Odrzucone: całe e2e checkoutu w dwóch projektach PL i EN.
- D5: Brakujący klucz EN pokazuje tekst PL z ostrzeżeniem (R9); rozstrzygania zależne od istnienia klucza sprawdzają je (`t.has`) zamiast porównywać wynik z kluczem. Odrzucone: brakujący klucz EN pokazuje sam klucz.
- D6: Przełącznik to przycisk z menu (R4). Odrzucone: jeden przycisk przełączający bez menu.
- D7: Regulamin i polityka prywatności dostają pełne tłumaczenie EN; komunikat odmowy wgrania plików (tylko admin) zostaje po polsku. Odrzucone: regulamin i polityka tylko po polsku.
- D8: Wartości atrybutów wariantów z bazy zostają po polsku; tłumaczone są tylko etykiety. Odrzucone: tłumaczenie wartości atrybutów z seeda.
- D9: Odczyt języka (R2) jest w konfiguracji next-intl dla żądania; `proxy.ts` zostaje bez zmian, wykryty język nie trafia do ciasteczka. Odrzucone: zapis wykrytego języka w ciasteczku przy pierwszej wizycie przez rozszerzony `proxy.ts`.
- D10: Testy unit i integracyjne domyślnie renderują po polsku przez wspólny helper z providerem next-intl. Odrzucone: drugi przebieg kluczowych testów formularzy w EN.
- D11: Teksty EN pisze build, brytyjskim angielskim (zgodnie z `en-GB`); użytkownik sprawdza je w PR. Odrzucone: amerykański angielski.
- D12: Teksty strony błędu globalnego (bez providera i języka z serwera) są zawsze po polsku, zgodnie z `lang="pl"` (R11). Odrzucone: odczyt ciasteczka języka w przeglądarce.

## Contracts

Ciasteczko `__dg_locale`: wartość „pl” albo „en”, ważność 1 rok, ustawiane tylko przez przełącznik (R5); nazwa zgodna z istniejącymi ciasteczkami projektu (`__dg_guest_cart`, `__dg_order`).

## Constraints

- `next-intl` nie jest zainstalowany; projekt używa next 16.2.6 i zod ^4.4.3.
- Dziś cały polski JSON trafia do bundla klienta, bo komponenty klienckie importują `t` bezpośrednio, bez providera.

## Tests

Zgodność kluczy w teście unit; wykrywanie przy pierwszej wizycie w e2e (Playwright). Dziś testy unit używają prawdziwego `t` i prawdziwych polskich JSON-ów, polskie teksty są w asercjach około 58 ze 107 plików unit i około 12 z 41 integracyjnych, a wszystkie e2e szukają po polskich tekstach. Playwright nie ustawia locale, a Chromium wysyła `Accept-Language: en-US`. Brak dziś testu i kroku CI sprawdzającego klucze i18n.

## Code

- i18n/translate.ts:12 | `t(key, params?)`: synchroniczna funkcja globalna z jednym językiem, bez argumentu języka i kontekstu żądania | R1, R9, R10
- i18n/translate.ts:19-26 | szukanie klucza po ścieżce z kropkami w `messages`; brakujący klucz zwraca sam klucz | R9, R10
- i18n/translate.ts:29-33 | interpolacja `{name}` regexem, nieznany placeholder zostaje; brak pluralizacji/ICU | R1
- i18n/messages.ts | statyczny import wszystkich JSON-ów, przestrzeń nazw = nazwa pliku (errors, forms, nav, layout, pages, pagination, terms, privacy, auth, products, cart, checkout, orders, admin, wishlist); `export type Messages = typeof messages` | R8, R13
- i18n/messages.ts:55 | `auth` = login + register + password-reset złączone | R8
- i18n/messages.ts:58 | `products` = list + detail złączone | R8
- ARCHITECTURE.md:3278 | ADR-016: i18n per feature, kolektor w `i18n/messages.ts` | R8
- i18n/pl/\*\* | około 577 kluczy: admin/admin.json 127, orders/orders.json 90, checkout/checkout.json 48, common/errors.json 47, cart/cart.json 40, products/list.json 27, auth/login.json 26, auth/password-reset.json 24, common/layout.json 23, auth/register.json 20, common/privacy.json 19 (długie teksty), common/terms.json 19 (długie teksty), wishlist/wishlist.json 10, common/nav.json 9, common/pages.json 8, common/forms.json 6, products/detail.json 5, common/pagination.json 4 | R8, R12
- app/\*\* | 23 strony i layouty z `t()` (około 532 wywołań `t(` w app/components/features/lib) | R1
- app/layout.tsx | tylko ThemeProvider i Toaster | R1
- app/layout.tsx:26 | `<html lang="pl">` | R11
- app/global-error.tsx:20 | `<html lang="pl">`, komponent kliencki z `t` | R11
- app/\*\*/error.tsx | komponenty klienckie z `t` | R1
- components/layout/site-header.tsx:57-61 | async RSC; renderuje `ThemeToggle`, `HeaderCart`, `HeaderAuth` w `div.ml-auto` | R1, R4, R6
- components/layout/site-footer.tsx | komponent serwerowy z `t()` | R1
- components/shared/product-card.tsx | komponent serwerowy z `t()` | R1
- components/shared/pagination.tsx | komponent serwerowy z `t()` | R1
- features/orders/components/\* | komponenty serwerowe z `t()` | R1
- features/checkout/components/checkout-summary.tsx | komponent serwerowy z `t()` | R1
- components/form/\* | 8 komponentów klienckich z `t` z `@/i18n/translate`, wołają `resolveErrorMessage` | R1
- components/layout/header-auth.tsx, header-cart.tsx, user-menu.tsx | komponenty klienckie z `t` | R1
- components/shared/error-report.tsx | komponent kliencki z `t` | R1
- components/theme/theme-toggle.tsx | przełącznik motywu, komponent kliencki z `t` | R1, R4
- features/auth/components/ (auth-card-tabs, auth-header, auth-switch-link i 4 formularze) | komponenty klienckie z `t` | R1
- features/cart/components/ (add-to-cart-form, cart-item-quantity, cart-item-row) | komponenty klienckie z `t` | R1
- features/checkout/components/checkout-form.tsx | komponent kliencki z `t` | R1
- features/orders/components/ (order-payment-pending, retry-payment-button) | komponenty klienckie z `t` | R1
- features/products/components/ (filter-sidebar, product-gallery, products-sort) | komponenty klienckie z `t` | R1
- features/wishlist/components/ (wishlist-heart, wishlist-list) | komponenty klienckie z `t` | R1
- app/privacy/page.tsx:29-31, app/terms/page.tsx:29-31 | klucze `privacy.sections.${s}.*` i `terms.sections.${s}.*` | R8
- app/admin/layout.tsx | panel admina renderuje się w root layoucie, z tym samym nagłówkiem | R6
- proxy.ts:6-10 | tylko auth: `export { auth as proxy } from "@/lib/auth/auth.edge"`, matcher `["/admin/:path*", "/account/:path*"]`; strony sklepu przez niego nie przechodzą | R2, R3
- lib/auth/auth.config.ts:11-39 | logika auth proxy | R2
- lib/cart/guest-cookie.ts:4 | ciasteczko `__dg_guest_cart` | R5
- lib/orders/order-cookie.ts:10 | ciasteczko `__dg_order` | R5
- tests/e2e/ | admin-orders, admin-panel, admin-products, cart, checkout, homepage, login, password-reset, privacy, product-detail, products, register, terms, user-journey, wishlist, `helpers/guest-checkout.ts`; szukają po polskich tekstach | R14
- playwright.config.ts | nie ustawia locale | R14, R15
- .github/workflows/ci.yml | typecheck, lint, format, test:coverage, build, e2e | R12
- .husky/pre-push | typecheck + `npm test` | R12
- package.json | brak `next-intl`; next 16.2.6, zod ^4.4.3 | R1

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
