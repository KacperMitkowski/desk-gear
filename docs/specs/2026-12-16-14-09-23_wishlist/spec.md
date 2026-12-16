# Lista życzeń klienta: serce na PLP i PDP

Zalogowany klient odkłada produkt na listę życzeń sercem na liście produktów i na stronie produktu (issue #78, faza P1).

## Goal

Zalogowany klient nie ma jak odłożyć produktu „na później” bez wkładania go do koszyka. Lista życzeń jest wymieniona w Fazie 3 planu rozwoju projektu (issue #78). Ta faza daje klientowi sposób oznaczania i odznaczania produktów tam, gdzie je przegląda.

## Requirements

- R1: Przy produkcie widać serce (ikona `Heart`), puste, gdy produktu nie ma na liście życzeń zalogowanego klienta, wypełnione, gdy jest.
  - R1.1: karta na liście produktów (PLP): w prawym górnym rogu obrazka, jako element obok linku karty, nie w nim; kliknięcie serca nie otwiera strony produktu
  - R1.2: strona produktu (PDP): obok przycisku „Dodaj do koszyka”
- R2: Kliknięcie serca przez zalogowanego klienta dodaje produkt do jego listy życzeń albo go z niej usuwa; stan serca zmienia się od razu, a przy sukcesie nie pojawia się toast.
- R3: Gdy zapis się nie uda, serce wraca do poprzedniego stanu i pojawia się toast z błędem.
- R4: `aria-label` serca to „Dodaj do listy życzeń”, gdy produktu nie ma na liście, albo „Usuń z listy życzeń”, gdy jest.
- R5: Dodanie produktu, który już jest na liście klienta, kończy się sukcesem bez drugiego wpisu, a serce pokazuje stan zgodny z bazą.
- R6: Usunięcie produktu, którego nie ma na liście klienta, kończy się sukcesem.
- R7: Dodanie niedostępnego produktu kończy się błędem z komunikatem „Ten produkt jest niedostępny”, pokazanym w toaście, a serce wraca do stanu pustego.
  - R7.1: produkt z `isActive = false`
  - R7.2: produkt bez wariantów
  - R7.3: produkt nieistniejący
- R8: Usunięcie niedostępnego produktu z listy życzeń działa zawsze.
  - R8.1: produkt wyłączony
  - R8.2: produkt nieistniejący
- R9: Kliknięcie serca przez niezalogowanego przenosi na `/login?callbackUrl=<bieżąca ścieżka z parametrami>`; po zalogowaniu klient wraca na tę stronę, a produkt nie jest dodawany automatycznie.
  - R9.1: karta na liście produktów (PLP)
  - R9.2: strona produktu (PDP)
- R10: Admin, jako zwykły użytkownik z rolą ADMIN, może mieć listę życzeń jak każdy zalogowany.
- R11: Wpisy listy życzeń znikają razem z rekordem, którego dotyczą.
  - R11.1: usunięcie użytkownika
  - R11.2: usunięcie produktu

## Out of scope

- Lista życzeń dla gościa, udostępnianie listy, powiadomienia o spadku ceny lub dostępności (issue #78).

## Must not change

- Karta na liście produktów nadal w całości prowadzi do strony produktu.
- Przycisk „Dodaj do koszyka” na stronie produktu działa bez zmian.

## Decisions

- D1: Lista życzeń to osobny model `WishlistItem` (Contracts), decyzja użytkownika; odrzucona opcja: tablica `productId` w polu `User`.
- D2: Powtórzone dodanie i usunięcie nieobecnego produktu to sukces (R5, R6); odrzucona opcja: błąd „Produkt jest już na liście życzeń”.
- D3: Toast tylko przy błędzie (R2, R3); odrzucona opcja: toast przy sukcesie.
- D4: Po zalogowaniu produkt nie jest dodawany (R9); odrzucona opcja: automatyczne dodanie po zalogowaniu.

## Contracts

Nowy model danych, migracja `add_wishlist`:

```
WishlistItem
  id
  userId     -> User,    onDelete: Cascade
  productId  -> Product, onDelete: Cascade
  createdAt
  unique (userId, productId)
  index  (userId, createdAt)
```

## Tests

Akcje dodania i usunięcia w testach integracyjnych z prawdziwą bazą, z mockowaną sesją i mockowanym `next/cache`; serce jako komponent klienta w teście jednostkowym jsdom obok komponentu.

## Code

- features/products/repositories/product.repository.ts:49 | `LISTED = { isActive: true, variants: { some: {} } }` daje widoczność produktu na liście | R7
- features/products/services/product.service.ts:35-37 | `getBySlug` woła `notFound()`, więc PDP wyłączonego produktu daje 404 | R7
- prisma/schema.prisma:108 | model `Product`; aplikacja nigdzie nie usuwa produktów | R11
- prisma/schema.prisma:34 | model `User`, rola CUSTOMER/ADMIN; relacje użytkownika używają `onDelete: Cascade` | R10, R11
- app/products/(list)/page.tsx | jedyna lista produktów, serwerowy komponent, dynamiczny per żądanie, bez cache | R1.1, R9.1
- components/shared/product-card.tsx:18-21 | karta, serwerowy komponent, cała jest jednym `<Link>`, obrazek w `relative h-64` | R1.1, R9.1
- app/products/[slug]/page.tsx | strona produktu | R1.2, R9.2
- features/cart/components/add-to-cart-form.tsx | `AddToCartForm`, komponent klienta, ostatni element prawej kolumny PDP | R1.2
- lib/auth/auth | `auth()` daje sesję z `session.user.id` | R2, R9, R10
- app/(auth)/login/page.tsx | logowanie z parametrem `callbackUrl` | R9
- features/auth/utils.ts:45 | `isSafeRedirectPath` przepuszcza tylko ścieżki względne w `callbackUrl` | R9
- components/layout/header-auth.tsx:28 | buduje link logowania z `callbackUrl` bieżącej strony | R9
- lib/actions/ | `ActionResult` i `toActionResult` dla wyników akcji | R2, R3, R5, R6, R7, R8
- lib/db/prisma.ts | klient Prisma używany przez repozytoria | R2, R11
- i18n/messages.ts | rejestr tekstów z i18n/pl/<obszar>/<plik>.json, używanych przez `t()` z i18n/translate.ts | R4, R7
- lib/routes.ts | trasy w `ROUTES` | R9
- tests/integration/admin-change-order-status.integration.test.ts:14-15 | wzorzec mockowania sesji (`vi.mock("@/lib/auth/auth")`) i `next/cache` | R2, R5, R6, R7, R8

## Phases

- Issue #78. Poza zakresem: lista życzeń dla gościa, udostępnianie listy, powiadomienia o spadku ceny lub dostępności (issue #78).
- Produkt „wyłączony” to `isActive = false` albo bez wariantów; jego PDP daje 404 (`getBySlug`).

### P1 - Serce na PLP i PDP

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
