"use server"

import { revalidatePath } from "next/cache"

import { getCartContext } from "@/features/cart/context"
import { type UpdateCartItemInput, updateCartItemSchema } from "@/features/cart/schemas"
import { updateCartItem } from "@/features/cart/services/cart.service"
import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { setGuestCartCookie } from "@/lib/cart/guest-cookie"
import { ROUTES } from "@/lib/routes"

// Ustawienie ilości pozycji koszyka gościa albo zalogowanego (R16): kontekst, walidacja, serwis (transakcja),
// cookie gościa przedłużone do 30 dni (R24), odświeżenie layoutu, żeby /cart i badge w headerze policzyły się na nowo (R23, D10).
export async function updateCartItemAction(
  input: UpdateCartItemInput,
): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    const ctx = await getCartContext()
    const data = updateCartItemSchema.parse(input)

    const { guestToken } = await updateCartItem(ctx, data.itemId, data.quantity)
    if (guestToken) await setGuestCartCookie(guestToken)

    revalidatePath(ROUTES.HOME, "layout")
    return null
  })
}
