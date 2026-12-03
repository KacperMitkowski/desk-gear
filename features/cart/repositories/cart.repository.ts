import { variantAttributesSchema } from "@/features/products/schemas"
import { prisma } from "@/lib/db/prisma"
import type { Prisma } from "@/lib/generated/prisma"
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
              attributes: true,
              product: {
                select: {
                  name: true,
                  slug: true,
                  isActive: true,
                  images: {
                    where: { isPrimary: true },
                    orderBy: [{ position: "asc" }, { id: "asc" }],
                    take: 1,
                    select: { path: true, alt: true },
                  },
                },
              },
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
      productSlug: item.variant.product.slug,
      image: item.variant.product.images[0] ?? null,
      attributes: variantAttributesSchema.parse(item.variant.attributes),
      quantity: item.quantity,
      unitPrice: toMoney(item.variant.priceGross),
      stock: item.variant.stockQuantity,
      productActive: item.variant.product.isActive,
    })),
  }
}

// --- Mutacje: wszystkie działają w transakcji serwisu (D14), stąd klient `tx` z zewnątrz. ---

export type CartTx = Prisma.TransactionClient

// Wariant do dodania: stan i aktywność produktu (aktywność tylko na Product.isActive); brak wariantu -> null.
export async function findVariantForCart(
  tx: CartTx,
  variantId: string,
): Promise<{ stock: number; productActive: boolean } | null> {
  const variant = await tx.productVariant.findUnique({
    where: { id: variantId },
    select: { stockQuantity: true, product: { select: { isActive: true } } },
  })
  if (!variant) return null
  return { stock: variant.stockQuantity, productActive: variant.product.isActive }
}

// Id koszyka właściciela z kontekstu bez pozycji; brak koszyka (albo brak tokenu gościa) -> null.
export async function findCartId(tx: CartTx, ctx: CartContext): Promise<string | null> {
  const where =
    ctx.kind === "user"
      ? { userId: ctx.userId }
      : ctx.guestToken
        ? { guestToken: ctx.guestToken }
        : null
  if (!where) return null
  const cart = await tx.cart.findUnique({ where, select: { id: true } })
  return cart?.id ?? null
}

// Zapis koszyka zakłada blokadę wiersza do końca transakcji: równoległe dodania do tego samego koszyka
// ustawiają się w kolejce, więc reguła stocku widzi ilość po poprzednim dodaniu.
export async function touchCart(tx: CartTx, cartId: string, expiresAt: Date | null): Promise<void> {
  await tx.cart.update({
    where: { id: cartId },
    data: { updatedAt: new Date(), ...(expiresAt ? { expiresAt } : {}) },
  })
}

// Blokuje wiersz koszyka gościa o tym tokenie do końca transakcji i zwraca jego id; null, gdy go nie ma.
// Warunek na token jest sprawdzany ponownie po zdjęciu cudzej blokady, więc koszyk przejęty w tym czasie
// przez innego użytkownika nie zostanie zwrócony.
export async function lockGuestCart(tx: CartTx, guestToken: string): Promise<string | null> {
  const [cart] = await tx.cart.updateManyAndReturn({
    where: { guestToken },
    data: { updatedAt: new Date() },
    select: { id: true },
  })
  return cart?.id ?? null
}

export async function createCart(
  tx: CartTx,
  owner: { userId: string } | { guestToken: string },
  expiresAt: Date | null,
): Promise<string> {
  const cart = await tx.cart.create({ data: { ...owner, expiresAt }, select: { id: true } })
  return cart.id
}

export async function findItemQuantity(
  tx: CartTx,
  cartId: string,
  variantId: string,
): Promise<number> {
  const item = await tx.cartItem.findUnique({
    where: { cartId_variantId: { cartId, variantId } },
    select: { quantity: true },
  })
  return item?.quantity ?? 0
}

// Jedna pozycja na wariant (R13): ustawia łączną ilość pozycji, tworząc ją przy pierwszym dodaniu.
export async function setItemQuantity(
  tx: CartTx,
  cartId: string,
  variantId: string,
  quantity: number,
): Promise<void> {
  await tx.cartItem.upsert({
    where: { cartId_variantId: { cartId, variantId } },
    create: { cartId, variantId, quantity },
    update: { quantity },
  })
}

// Pozycja wskazana id, tylko z podanego koszyka (R22): stan wariantu i aktywność produktu do reguł R17, R18.
export async function findCartItemForUpdate(
  tx: CartTx,
  cartId: string,
  itemId: string,
): Promise<{ stock: number; productActive: boolean } | null> {
  const item = await tx.cartItem.findFirst({
    where: { id: itemId, cartId },
    select: {
      variant: { select: { stockQuantity: true, product: { select: { isActive: true } } } },
    },
  })
  if (!item) return null
  return { stock: item.variant.stockQuantity, productActive: item.variant.product.isActive }
}

export async function updateItemQuantity(
  tx: CartTx,
  itemId: string,
  quantity: number,
): Promise<void> {
  await tx.cartItem.update({ where: { id: itemId }, data: { quantity } })
}

// Przejęcie koszyka gościa przez użytkownika jednym zapisem (D3): właściciel zmienia się z tokenu gościa
// na userId, a data wygaśnięcia znika, razem, bo koszyk ma dokładnie jednego właściciela. Zapis blokuje
// wiersz do końca transakcji, a unikalny userId odrzuca przejęcie, gdy użytkownik ma już koszyk.
// Brak koszyka gościa o tym tokenie (także wygasłego, D6, który też jest przejmowany) -> null.
export async function assignGuestCartToUser(
  tx: CartTx,
  guestToken: string,
  userId: string,
): Promise<string | null> {
  const [cart] = await tx.cart.updateManyAndReturn({
    where: { guestToken },
    data: { userId, guestToken: null, expiresAt: null, updatedAt: new Date() },
    select: { id: true },
  })
  return cart?.id ?? null
}

// Pozycje koszyka ze stanem wariantu i aktywnością produktu, do przycięcia ilości przy scalaniu (R4, R5).
export async function findCartItemsStock(
  tx: CartTx,
  cartId: string,
): Promise<
  Array<{ id: string; variantId: string; quantity: number; stock: number; productActive: boolean }>
> {
  const items = await tx.cartItem.findMany({
    where: { cartId },
    select: {
      id: true,
      variantId: true,
      quantity: true,
      variant: { select: { stockQuantity: true, product: { select: { isActive: true } } } },
    },
  })
  return items.map((item) => ({
    id: item.id,
    variantId: item.variantId,
    quantity: item.quantity,
    stock: item.variant.stockQuantity,
    productActive: item.variant.product.isActive,
  }))
}

// Usuwa koszyk razem z pozycjami (kaskada cart_item), np. koszyk gościa po scaleniu (R5).
export async function deleteCart(tx: CartTx, cartId: string): Promise<void> {
  await tx.cart.delete({ where: { id: cartId } })
}

// Usuwa pozycję wskazaną id, tylko z podanego koszyka (R22); false, gdy takiej pozycji w koszyku nie ma.
export async function deleteCartItem(tx: CartTx, cartId: string, itemId: string): Promise<boolean> {
  const { count } = await tx.cartItem.deleteMany({ where: { id: itemId, cartId } })
  return count > 0
}
