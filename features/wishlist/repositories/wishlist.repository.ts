import { prisma } from "@/lib/db/prisma"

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
