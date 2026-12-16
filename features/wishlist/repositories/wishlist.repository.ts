import { prisma } from "@/lib/db/prisma"

// Wpis listy życzeń użytkownika; istniejący wpis zostaje bez zmian (R5, D2). `skipDuplicates` to jedno
// INSERT ... ON CONFLICT DO NOTHING na unikalnym (userId, productId), więc równoległe dodania nie rzucają.
export async function createIfAbsent(userId: string, productId: string): Promise<void> {
  await prisma.wishlistItem.createMany({ data: [{ userId, productId }], skipDuplicates: true })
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
