import { isProductListed } from "@/features/products/repositories/product.repository"
import { AppErrors } from "@/lib/errors/app-error"

import {
  createIfAbsent,
  deleteByUserAndProduct,
  findProductIds,
} from "../repositories/wishlist.repository"

// Dodanie produktu do listy życzeń (R2). Produkt nieaktywny, bez wariantów albo nieistniejący to jeden błąd
// (R7); powtórzone dodanie to sukces bez drugiego wpisu (R5, D2).
export async function addToWishlist(userId: string, productId: string): Promise<void> {
  if (!(await isProductListed(productId))) throw AppErrors.wishlistProductUnavailable()
  await createIfAbsent(userId, productId)
}

// Usunięcie produktu z listy życzeń (R2). Bez sprawdzania produktu: wyłączony i nieistniejący też da się
// usunąć (R8), a nieobecny na liście to sukces (R6, D2).
export async function removeFromWishlist(userId: string, productId: string): Promise<void> {
  await deleteByUserAndProduct(userId, productId)
}

// Id produktów z `productIds`, które użytkownik ma na liście życzeń (R5): stan serca zgodny z bazą.
export async function getWishlistedProductIds(
  userId: string,
  productIds: string[],
): Promise<string[]> {
  return findProductIds(userId, productIds)
}
