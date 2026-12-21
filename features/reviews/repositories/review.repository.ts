import { prisma } from "@/lib/db/prisma"

// Opinia na liście strony produktu (R13): ocena, tekst i data; bez żadnych danych autora.
export type ReviewListItem = {
  id: string
  rating: number
  text: string
  createdAt: Date
}

// Opinie produktu od najnowszej, `skip`/`take` wycinają stronę; `id` (UUID v7, rosnący w czasie) rozstrzyga
// remisy `createdAt`. Zapytanie wybiera tylko pola listy, więc autor (`userId`, e-mail) nie opuszcza bazy (R13).
export async function findByProduct(
  productId: string,
  { skip, take }: { skip: number; take: number },
): Promise<ReviewListItem[]> {
  return prisma.review.findMany({
    where: { productId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip,
    take,
    select: { id: true, rating: true, text: true, createdAt: true },
  })
}

// Liczba opinii produktu: podstawa liczby stron.
export async function countByProduct(productId: string): Promise<number> {
  return prisma.review.count({ where: { productId } })
}
