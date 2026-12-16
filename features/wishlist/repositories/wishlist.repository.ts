import {
  LIST_INCLUDE,
  toListItemIfListed,
} from "@/features/products/repositories/product.repository"
import { prisma } from "@/lib/db/prisma"
import type { Money } from "@/lib/money/types"

// Wpis listy życzeń użytkownika; istniejący wpis zostaje bez zmian (R5, D2). `skipDuplicates` to jedno
// INSERT ... ON CONFLICT DO NOTHING na unikalnym (userId, productId), więc równoległe dodania nie rzucają.
export async function createIfAbsent(userId: string, productId: string): Promise<void> {
  await prisma.wishlistItem.createMany({ data: [{ userId, productId }], skipDuplicates: true })
}

// Usuwa wpis użytkownika dla produktu; brak wpisu to nie błąd (R6, D2). `deleteMany` nie rzuca przy braku
// rekordu i nie dotyka wpisów innych użytkowników ani innych produktów.
export async function deleteByUserAndProduct(userId: string, productId: string): Promise<void> {
  await prisma.wishlistItem.deleteMany({ where: { userId, productId } })
}

// Spośród podanych id produktów te, które są na liście życzeń użytkownika (R5). Wpisy innych użytkowników pomija.
export async function findProductIds(userId: string, productIds: string[]): Promise<string[]> {
  if (productIds.length === 0) return []
  const rows = await prisma.wishlistItem.findMany({
    where: { userId, productId: { in: productIds } },
    select: { productId: true },
  })
  return rows.map((row) => row.productId)
}

// Pozycja listy życzeń do wyświetlenia (R2, R5): produkt dostępny ma slug i cenę „od”, wyłączony (albo bez
// wariantów) tylko zdjęcie i nazwę. Money jest stringiem, więc pozycja przechodzi do komponentu klienta.
export type WishlistEntry = {
  productId: string
  name: string
  primaryImage: { path: string; alt: string } | null
} & ({ available: true; slug: string; priceFrom: Money } | { available: false })

// Wszystkie pozycje użytkownika (R1, R3), od ostatnio dodanej; `id` (UUID v7, rosnący w czasie) rozstrzyga remisy
// `createdAt`. Dostępność i cenę „od” rozstrzyga `product.repository`, tak jak na liście produktów.
export async function findByUser(userId: string): Promise<WishlistEntry[]> {
  const rows = await prisma.wishlistItem.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: { product: { include: LIST_INCLUDE } },
  })
  return rows.map(({ product }): WishlistEntry => {
    const base = {
      productId: product.id,
      name: product.name,
      primaryImage: product.images[0]
        ? { path: product.images[0].path, alt: product.images[0].alt }
        : null,
    }
    const listed = toListItemIfListed(product)
    return listed
      ? { ...base, available: true, slug: listed.slug, priceFrom: listed.priceFrom }
      : { ...base, available: false }
  })
}
