import type { Money } from "@/lib/money/types"

type VariantLike = { sku: string; price: Money; stock: number }

// Wariant startowy PDP: najtańszy ze stanem > 0 (remis: najniższy SKU); gdy żaden nie jest dostępny,
// najtańszy ze wszystkich (remis: najniższy SKU). Ceny porównujemy jako liczby (stringi "1000.00" < "99.00").
// Wymaga co najmniej jednego wariantu — serwis gwarantuje to przez 404 dla produktu bez wariantów.
export function getStartingVariant<T extends VariantLike>(variants: T[]): T {
  const available = variants.filter((v) => v.stock > 0)
  const pool = available.length > 0 ? available : variants
  return pool.reduce((best, v) => {
    const diff = Number(v.price) - Number(best.price)
    if (diff !== 0) return diff < 0 ? v : best
    return v.sku < best.sku ? v : best
  })
}
