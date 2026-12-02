### Powiązane zadania

- refs #28 (P1; variant picker w P2)

### Podsumowanie zmian

- Lista produktów i jej skeleton przeniesione do grupy tras `app/products/(list)/`
- Placeholder obrazka wydzielony z `ProductCard` do współdzielonego `ProductImagePlaceholder`
- Nowa strona `app/products/[slug]`: marka, nazwa, opis, galeria zdjęć (miniatury z widocznym fokusem klawiatury)
- Cena i dostępność wariantu startowego (najtańszy wariant na stanie, remis rozstrzyga SKU), bez pokazywania liczby sztuk
- Przycisk "Dodaj do koszyka" (bez akcji, nieaktywny przy braku na stanie)
- Strona 404 dla nieistniejącego, nieaktywnego lub pozbawionego wariantów produktu (`not-found.tsx`, teksty w `i18n/pl/products/detail.json`)
- Atrybuty wariantów parsowane przez `variantAttributesSchema`: błędne dane kończą się błędem strony
- Metadane strony produktu: tytuł "{nazwa} | DeskGear"
- Hook `commit-msg` akceptuje też formaty commitów vibera (`T<n> - <tytuł>`, `type(scope): opis`), opisane w `ARCHITECTURE.md`

### Plan testów

- [x] `npm run build` przechodzi
- [x] `npm test`: 41 plików, 234 testy (unit + integracyjne) przechodzą
- [x] E2E `tests/e2e/product-detail.spec.ts` (strona produktu, 404 ze statusem) przechodzi
- [ ] Ręczne sprawdzenie strony produktu i galerii w przeglądarce

Refs #28

<!-- This is an auto-generated comment: release notes by coderabbit.ai -->

<!-- coderabbit-ai-generated:v1 -->

## Summary by CodeRabbit

- **New Features**
  - Product cards now open dedicated detail pages with product images, descriptions, brand information, and pricing.
  - Browse product images in a gallery with selectable thumbnails; products without images show a placeholder.
  - Product pages display availability, and the add-to-cart button is disabled when the product is out of stock.
  - Missing or unavailable products show a not-found page with a link back to the product list.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
