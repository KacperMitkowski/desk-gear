import { t } from "@/i18n/translate"

const SEPARATOR = " · "

function formatValue(value: unknown): string {
  if (typeof value === "boolean") return t(value ? "cart.attributes.yes" : "cart.attributes.no")
  return String(value)
}

// Atrybuty wariantu pod nazwą pozycji (R4, D1): "Etykieta: wartość" rozdzielone " · ".
// Dyskryminator `categoryType` nie jest atrybutem; klucze nieobecne w wariancie nie pojawiają się w tekście.
// Klucz bez etykiety w tłumaczeniach pokazuje się pod własną nazwą.
export function formatVariantAttributes(attributes: Readonly<Record<string, unknown>>): string {
  return Object.entries(attributes)
    .filter(([key, value]) => key !== "categoryType" && value !== undefined && value !== null)
    .map(([key, value]) => {
      const labelKey = `cart.attributes.labels.${key}`
      const translated = t(labelKey)
      const label = translated === labelKey ? key : translated
      return `${label}: ${formatValue(value)}`
    })
    .join(SEPARATOR)
}
