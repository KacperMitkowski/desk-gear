# Outcome: Strona listy życzeń `/account/wishlist` z usuwaniem pozycji i linkiem w menu użytkownika

Issue: #78

## Summary

Delivered: zalogowany klient ma stronę `/account/wishlist` z własnymi pozycjami od ostatnio dodanej, ze zdjęciem, nazwą, ceną „od”, linkiem i przyciskiem „Usuń”, z pustym stanem i obsługą produktu wyłączonego (R1-R5, R7); strona chroniona jak zamówienia (R6); „Usuń” działa od razu, z cofnięciem i toastem przy błędzie (R8), a usunięcie odświeża stronę (R9); link „Lista życzeń” w menu użytkownika (R10); zbędny test PDP usunięty (R11); testy E2E obu przebiegów (R12); ARCHITECTURE.md z `WishlistItem` i oznaczeniem zrobione oraz `features/wishlist/CLAUDE.md` (R13, R14). Wszystkie 7 zadań gotowe.
Not delivered: none
Spec drift: none
Next: nic z zadań nie zostało wstrzymane; test verdict w facts to SKIP, więc testy nie zostały uruchomione w tym przebiegu i warto puścić pełny zestaw (integracyjne, jednostkowe, Playwright). W notatce T3 jest wpis recenzji „Critical by kind | Test 1” bez opisu rozstrzygnięcia, do sprawdzenia.

## Tasks

- T1 - Strona /account/wishlist z pozycjami listy życzeń: done fab0a72
- T2 - Natychmiastowe usuwanie pozycji z widoku listy życzeń: done 87bfc16
- T3 - Odświeżanie /account/wishlist po usunięciu z listy życzeń: done c01111e
- T4 - Link Lista życzeń w menu użytkownika: done b9c84f2
- T5 - Usuń zbędny test przycisku Dodaj do koszyka na PDP: done db47945
- T6 - Testy E2E przebiegów listy życzeń: done 416b7cd
- T7 - Dokumentacja listy życzeń w ARCHITECTURE.md i zasady modułu: done c80d872

## Notes

### T1

- decision | Test layer for TDD: required with Tests: integration only | no unit/composite tests and no red run (task names only the page seam via an integration test); written after the code.
- decision | "Usuń" button behaviour in T1 | WishlistList is already a client component calling removeFromWishlistAction (error toast only); no router.refresh/optimism: the refresh comes from R9 (T3) and the optimistic view from T2, which extends this file.
- decision | Empty state placement | WishlistList renders WishlistEmptyState itself when entries is empty, so T2's R8.3 needs no page change.

### T2

- decision | How to keep a removed item hidden after success without a prop refresh | local `hiddenIds` set in WishlistList; success leaves the id hidden, error deletes it (item returns in its original order from `entries`). Not useOptimistic, which would restore the item once the transition ends.
- decision | Per-row `disabled` (pendingId) from T1 | removed: the row vanishes on click, so double-click cannot happen.

### T3

- review | Critical by kind | Test 1

### T6

- decision | Konto zalogowanego klienta w R12.1 | Własne konto per run zakładane przez rejestrację w UI (/register), jak w user-journey.spec.ts, usuwane w afterAll przez prisma; bez haszowania hasła w teście.
- decision | Trwałość „Usuń” w R12.1 | Po kliknięciu „Usuń” sprawdzam znikanie z widoku, a potem stan z serwera na PDP (serce „Dodaj do listy życzeń”) w toPass, bo widok usuwa optymistycznie i nawigacja mogła wyprzedzić akcję.

### T7

- decision | R13.4 "lista zadań w dalszej części dokumentu" (spec.md:85-86 wskazuje ARCHITECTURE.md:3290) | pozycja 3 w §18 "Otwarte pytania" (lista, na której jest Wishlist), oznaczona jako zrobiona przez przekreślenie, jak w §16
- decision | Verify: ARCHITECTURE.md w working copy miał końce linii CRLF (core.autocrlf=true, w indeksie LF), a prettier (endOfLine lf) zgłaszał cały plik; po samej zmianie końców linii treść była czysta | working copy ARCHITECTURE.md zapisany z LF; `git diff --stat` bez zmian (25 insertions, 2 deletions); pozostałe pliki working copy nietknięte
- decision | język features/wishlist/CLAUDE.md | angielski jak features/cart/CLAUDE.md, teksty UI cytowane po polsku dosłownie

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

### P2 - Strona listy życzeń (built)

- Strona `/account/wishlist`: kolejność od ostatnio dodanego; pozycja ma zdjęcie główne, nazwę, cenę jak na karcie PLP, link do PDP i przycisk „Usuń”; bez stronicowania, bez limitu, bez dodawania do koszyka; pusta lista: „Twoja lista życzeń jest pusta” i link do `/products` (Q4); odrzucona opcja: siatka kart PLP.
- Wyłączony produkt zostaje na liście ze zdjęciem i nazwą, bez ceny i linku, z etykietą „Niedostępny”, można go usunąć; brak stanu magazynowego bez osobnego oznaczenia (Q3); odrzucone opcje: etykieta „Brak w magazynie”, ukrywanie wyłączonych.
- Lista prywatna dla konta; strona chroniona jak `/account/orders` (proxy.ts i `auth()` z przekierowaniem na logowanie z `callbackUrl`).
- Link „Lista życzeń” w menu użytkownika (components/layout/user-menu.tsx) pod „Moje zamówienia”, dla każdego zalogowanego, także admina; bez licznika w nagłówku (Q5); odrzucona opcja: ikona z licznikiem.
- E2E: zalogowany dodaje sercem na PLP, widzi produkt na `/account/wishlist`, usuwa go, serce na PDP jest puste; niezalogowany po kliknięciu serca ląduje na logowaniu z `callbackUrl` (Q9).
- Dokumentacja: ARCHITECTURE.md dostaje `WishlistItem` w modelu danych i na diagramie ER, Wishlist w §16 Faza 3 oznaczona jako zrobiona; nowy features/wishlist/CLAUDE.md opisuje reguły powtórzeń i niedostępnego produktu (Q10).
