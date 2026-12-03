"use server"

import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"

import { getCartContext } from "@/features/cart/context"
import { type AddToCartInput, addToCartSchema } from "@/features/cart/schemas"
import { addToCart } from "@/features/cart/services/cart.service"
import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { GUEST_CART_COOKIE, guestCartCookieOptions } from "@/lib/cart/guest-cookie"
import { ROUTES } from "@/lib/routes"

// Dodanie wariantu do koszyka gościa albo zalogowanego (R10): kontekst, walidacja, serwis (transakcja),
// cookie gościa (R3, R4), odświeżenie layoutu, żeby badge w headerze policzył się na nowo (R19).
export async function addToCartAction(input: AddToCartInput): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    const ctx = await getCartContext()
    const data = addToCartSchema.parse(input)

    const { guestToken } = await addToCart(ctx, data.variantId, data.quantity)
    if (guestToken) {
      const cookieStore = await cookies()
      cookieStore.set(GUEST_CART_COOKIE, guestToken, guestCartCookieOptions(process.env.NODE_ENV))
    }

    revalidatePath(ROUTES.HOME, "layout")
    return null
  })
}
