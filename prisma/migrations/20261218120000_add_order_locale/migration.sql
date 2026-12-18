-- Język zamówienia (R3). Wartość domyślna w bazie daje „pl” istniejącym wierszom (R4) i zamówieniom zapisanym
-- bez tej kolumny przez starą wersję aplikacji, która działa jeszcze chwilę po migracji (R5, D1).

-- AlterTable
ALTER TABLE "order" ADD COLUMN     "locale" TEXT NOT NULL DEFAULT 'pl';

-- CHECK niewyrażalny w schema.prisma: tylko języki sklepu (R3).
ALTER TABLE "order"
  ADD CONSTRAINT "order_locale_check"
  CHECK ("locale" IN ('pl', 'en'));
