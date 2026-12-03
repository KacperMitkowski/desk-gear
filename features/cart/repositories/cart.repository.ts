import { prisma } from "@/lib/db/prisma"
import { toMoney } from "@/lib/money/types"

import type { CartContext, CartRow } from "../types"

// Koszyk właściciela z kontekstu (userId albo token gościa) z pozycjami; brak koszyka -> null.
// Tylko odczyt: nic nie tworzy ani nie przedłuża (R7). Decimal ceny mapujemy na Money tutaj.
export async function findCart(ctx: CartContext): Promise<CartRow | null> {
  const where =
    ctx.kind === "user"
      ? { userId: ctx.userId }
      : ctx.guestToken
        ? { guestToken: ctx.guestToken }
        : null
  if (!where) return null

  const cart = await prisma.cart.findUnique({
    where,
    select: {
      id: true,
      items: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          variantId: true,
          quantity: true,
          variant: {
            select: {
              sku: true,
              priceGross: true,
              stockQuantity: true,
              product: { select: { name: true, isActive: true } },
            },
          },
        },
      },
    },
  })
  if (!cart) return null

  return {
    id: cart.id,
    items: cart.items.map((item) => ({
      id: item.id,
      variantId: item.variantId,
      sku: item.variant.sku,
      productName: item.variant.product.name,
      quantity: item.quantity,
      unitPrice: toMoney(item.variant.priceGross),
      stock: item.variant.stockQuantity,
      productActive: item.variant.product.isActive,
    })),
  }
}
