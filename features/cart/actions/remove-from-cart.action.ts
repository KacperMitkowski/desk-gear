"use server"

import { revalidatePath } from "next/cache"

import { getCartContext } from "@/features/cart/context"
import { type RemoveFromCartInput, removeFromCartSchema } from "@/features/cart/schemas"
import { removeCartItem } from "@/features/cart/services/cart.service"
import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { setGuestCartCookie } from "@/lib/cart/guest-cookie"
import { ROUTES } from "@/lib/routes"

// Usunięcie pozycji z koszyka gościa albo zalogowanego (R19): kontekst, walidacja, serwis (transakcja),
// cookie gościa przedłużone do 30 dni (R24), odświeżenie layoutu, żeby /cart i badge w headerze policzyły się na nowo (R23, D10).
export async function removeFromCartAction(
  input: RemoveFromCartInput,
): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    const ctx = await getCartContext()
    const data = removeFromCartSchema.parse(input)

    const { guestToken } = await removeCartItem(ctx, data.itemId)
    if (guestToken) await setGuestCartCookie(guestToken)

    revalidatePath(ROUTES.HOME, "layout")
    return null
  })
}
