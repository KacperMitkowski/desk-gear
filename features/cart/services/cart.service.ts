import { findCart } from "../repositories/cart.repository"
import type { Cart, CartContext, CartItemRow } from "../types"

// Pozycja niedostępna: wariant ze stanem 0 albo wariant produktu nieaktywnego (R9).
function isAvailable(item: CartItemRow): boolean {
  return item.stock > 0 && item.productActive
}

// Odczyt koszyka dla komponentów serwerowych (R7): niczego nie zapisuje, brak koszyka to pusty koszyk (R5).
// itemCount = suma sztuk dostępnych pozycji (R8, D4).
export async function getCart(ctx: CartContext): Promise<Cart> {
  const cart = await findCart(ctx)
  if (!cart) return { id: null, items: [], itemCount: 0 }

  const items = cart.items.map((item) => ({ ...item, available: isAvailable(item) }))
  const itemCount = items.reduce((sum, item) => sum + (item.available ? item.quantity : 0), 0)
  return { id: cart.id, items, itemCount }
}
