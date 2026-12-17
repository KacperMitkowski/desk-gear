import { t } from "@/i18n/translate"
import type { Translate } from "@/lib/validation/resolve-error-message"

const SEPARATOR = " · "

function formatValue(value: unknown, translate: Translate): string {
  if (typeof value === "boolean") {
    return translate(value ? "cart.attributes.yes" : "cart.attributes.no")
  }
  return String(value)
}

// Atrybuty wariantu pod nazwą pozycji (R4, D1): "Etykieta: wartość" rozdzielone " · ".
// Dyskryminator `categoryType` nie jest atrybutem; klucze nieobecne w wariancie nie pojawiają się w tekście.
// Klucz bez etykiety w tłumaczeniach pokazuje się pod własną nazwą.
// `translate` zwraca sam klucz, gdy tekstu brak; komponenty dają tu tłumacza z next-intl (język żądania),
// a miejsca bez niego (maile, PDF, usługi) dostają domyślne polskie `t`.
export function formatVariantAttributes(
  attributes: Readonly<Record<string, unknown>>,
  translate: Translate = t,
): string {
  return Object.entries(attributes)
    .filter(([key, value]) => key !== "categoryType" && value !== undefined && value !== null)
    .map(([key, value]) => {
      const labelKey = `cart.attributes.labels.${key}`
      const translated = translate(labelKey)
      const label = translated === labelKey ? key : translated
      return `${label}: ${formatValue(value, translate)}`
    })
    .join(SEPARATOR)
}
