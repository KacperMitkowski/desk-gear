import { prisma } from "@/lib/db/prisma"
import { Prisma } from "@/lib/generated/prisma"
import { toMoney } from "@/lib/money/types"
import { AppErrors } from "@/lib/errors/app-error"
import { GUEST_CART_TTL_MS } from "@/lib/cart/guest-cookie"

import {
  assignGuestCartToUser,
  createCart,
  deleteCart,
  deleteCartItem,
  findCart,
  findCartId,
  findCartItemForUpdate,
  findCartItemsStock,
  findItemQuantity,
  findVariantForCart,
  lockGuestCart,
  setItemQuantity,
  touchCart,
  updateItemQuantity,
} from "../repositories/cart.repository"
import type {
  AddToCartOutcome,
  Cart,
  CartContext,
  CartItemRow,
  UpdateCartItemOutcome,
} from "../types"

// Pozycja niedostępna: wariant ze stanem 0 albo wariant produktu nieaktywnego (R9).
function isAvailable(item: Pick<CartItemRow, "stock" | "productActive">): boolean {
  return item.stock > 0 && item.productActive
}

// Odczyt koszyka dla komponentów serwerowych (R7): niczego nie zapisuje, brak koszyka to pusty koszyk (R5).
// itemCount = suma sztuk dostępnych pozycji (R8, D4). Kwoty liczone na Decimal; suma obejmuje tylko
// pozycje dostępne, każdą pełną ilością z koszyka, także ponad stan (R6, D2).
export async function getCart(ctx: CartContext): Promise<Cart> {
  const cart = await findCart(ctx)
  if (!cart) return { id: null, items: [], itemCount: 0, total: toMoney("0") }

  let total = new Prisma.Decimal(0)
  const items = cart.items.map((item) => {
    const available = isAvailable(item)
    const lineTotal = new Prisma.Decimal(item.unitPrice).times(item.quantity)
    if (available) total = total.plus(lineTotal)
    return { ...item, available, lineTotal: toMoney(lineTotal) }
  })
  const itemCount = items.reduce((sum, item) => sum + (item.available ? item.quantity : 0), 0)
  return { id: cart.id, items, itemCount, total: toMoney(total) }
}

// Dodanie wariantu do koszyka w jednej transakcji (D14): każdy błąd wycofuje całość, więc koszyk
// (także świeżo utworzony, R6) zostaje bez zmian. Kolejność: wariant (R14), koszyk (R3, R5, R6),
// reguła stocku (R12, D6), pozycja (R13).
export async function addToCart(
  ctx: CartContext,
  variantId: string,
  quantity: number,
): Promise<AddToCartOutcome> {
  try {
    return await addToCartOnce(ctx, variantId, quantity)
  } catch (error) {
    // Dwa równoległe pierwsze dodania użytkownika bez koszyka tworzą koszyk z tym samym unikalnym userId;
    // przegrany powtarza całą transakcję raz i trafia już na koszyk zwycięzcy (z blokadą przed odczytem ilości).
    if (ctx.kind === "user" && isUniqueViolation(error)) {
      return addToCartOnce(ctx, variantId, quantity)
    }
    throw error
  }
}

// Kod P2002 sprawdzany po polu `code` (jak w features/auth/utils), bo instanceof bywa zawodny pod HMR.
function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002"
}

async function addToCartOnce(
  ctx: CartContext,
  variantId: string,
  quantity: number,
): Promise<AddToCartOutcome> {
  const now = Date.now()
  // Rolling TTL (D3, R4): każda mutacja koszyka gościa przesuwa wygaśnięcie na 30 dni od teraz.
  const expiresAt = ctx.kind === "guest" ? new Date(now + GUEST_CART_TTL_MS) : null

  return prisma.$transaction(async (tx) => {
    const variant = await findVariantForCart(tx, variantId)
    if (!variant || !variant.productActive) throw AppErrors.productUnavailable()

    let guestToken: string | null = null
    let cartId = await findCartId(tx, ctx)
    if (cartId) {
      await touchCart(tx, cartId, expiresAt)
      guestToken = ctx.kind === "guest" ? ctx.guestToken : null
    } else if (ctx.kind === "user") {
      cartId = await createCart(tx, { userId: ctx.userId }, null)
    } else {
      // Brak cookie albo cookie wskazuje nieistniejący koszyk (R5): nowy token, stary nie wraca.
      guestToken = crypto.randomUUID()
      cartId = await createCart(tx, { guestToken }, expiresAt)
    }

    const inCart = await findItemQuantity(tx, cartId, variantId)
    if (inCart + quantity > variant.stock) {
      throw AppErrors.insufficientStock(variant.stock, inCart)
    }
    await setItemQuantity(tx, cartId, variantId, inCart + quantity)

    return { guestToken }
  })
}

// Ustawienie ilości pozycji wprost (R16) w jednej transakcji (D14). Kolejność: koszyk kontekstu (R22),
// blokada wiersza koszyka i przedłużenie TTL gościa (R24), pozycja z tego koszyka (R22), dostępność
// (R18, D7), stan (R17, D6). Każdy błąd wycofuje transakcję, więc pozycja i TTL zostają bez zmian.
export async function updateCartItem(
  ctx: CartContext,
  itemId: string,
  quantity: number,
): Promise<UpdateCartItemOutcome> {
  const expiresAt = ctx.kind === "guest" ? new Date(Date.now() + GUEST_CART_TTL_MS) : null

  return prisma.$transaction(async (tx) => {
    const cartId = await findCartId(tx, ctx)
    if (!cartId) throw AppErrors.cartItemNotFound()
    await touchCart(tx, cartId, expiresAt)

    const item = await findCartItemForUpdate(tx, cartId, itemId)
    if (!item) throw AppErrors.cartItemNotFound()
    if (item.stock <= 0 || !item.productActive) throw AppErrors.productUnavailable()
    if (quantity > item.stock) throw AppErrors.quantityExceedsStock(item.stock)

    await updateItemQuantity(tx, itemId, quantity)
    return { guestToken: ctx.kind === "guest" ? ctx.guestToken : null }
  })
}

// Usunięcie pozycji w jednej transakcji z blokadą wiersza koszyka (D14), także pozycji niedostępnej (R19).
// Kolejność: koszyk kontekstu (R22), blokada i przedłużenie TTL gościa (R24), usunięcie pozycji z tego
// koszyka (R22). Brak pozycji wycofuje transakcję, więc TTL zostaje bez zmian.
export async function removeCartItem(
  ctx: CartContext,
  itemId: string,
): Promise<UpdateCartItemOutcome> {
  const expiresAt = ctx.kind === "guest" ? new Date(Date.now() + GUEST_CART_TTL_MS) : null

  return prisma.$transaction(async (tx) => {
    const cartId = await findCartId(tx, ctx)
    if (!cartId) throw AppErrors.cartItemNotFound()
    await touchCart(tx, cartId, expiresAt)

    if (!(await deleteCartItem(tx, cartId, itemId))) throw AppErrors.cartItemNotFound()
    return { guestToken: ctx.kind === "guest" ? ctx.guestToken : null }
  })
}

// Scalenie koszyka gościa z koszykiem użytkownika po udanym logowaniu (D1), w jednej transakcji:
// każdy błąd wycofuje całość, więc oba koszyki zostają bez zmian (R7).
// Użytkownik bez koszyka (R4): koszyk gościa, także wygasły (D6), przechodzi na niego jednym zapisem (D3).
// Gdy równolegle powstał koszyk użytkownika, unikalny userId odrzuca zapis i wycofuje całość:
// użytkownik ma dokładnie jeden koszyk, a koszyk gościa zostaje bez zmian.
// Ilości pozycji dostępnych ponad stan są przycinane do stanu; niedostępne zostają z ilością gościa.
// Użytkownik z koszykiem (R5): najpierw blokada wiersza koszyka użytkownika, potem koszyka gościa (jak
// przy mutacjach koszyka), więc równoległe mutacje któregoś z nich czekają na koniec scalania. Każda
// pozycja gościa trafia do koszyka użytkownika z sumą ilości obu koszyków (bez wariantu u użytkownika:
// ilość gościa), przyciętą do stanu (D4); niedostępne sumowane bez przycinania (R6, D5).
// Na końcu koszyk gościa znika razem z pozycjami.
export async function mergeGuestIntoUser(guestToken: string, userId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const userCartId = await findCartId(tx, { kind: "user", userId })
    if (!userCartId) {
      const cartId = await assignGuestCartToUser(tx, guestToken, userId)
      if (!cartId) return

      for (const item of await findCartItemsStock(tx, cartId)) {
        if (isAvailable(item) && item.quantity > item.stock) {
          await updateItemQuantity(tx, item.id, item.stock)
        }
      }
      return
    }

    await touchCart(tx, userCartId, null)
    // Odczyt i blokada jednym warunkowym zapisem: koszyk przejęty równolegle przez inne konto (już bez
    // tokenu gościa) nie zostanie ani przepisany, ani usunięty.
    const guestCartId = await lockGuestCart(tx, guestToken)
    if (!guestCartId) return

    for (const item of await findCartItemsStock(tx, guestCartId)) {
      const sum = (await findItemQuantity(tx, userCartId, item.variantId)) + item.quantity
      const quantity = isAvailable(item) ? Math.min(sum, item.stock) : sum
      await setItemQuantity(tx, userCartId, item.variantId, quantity)
    }
    await deleteCart(tx, guestCartId)
  })
}
