"use server"

import { revalidatePath } from "next/cache"

import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { requireRole } from "@/lib/auth/require-role"
import { ROUTES } from "@/lib/routes"

import { type RemoveFromWishlistInput, removeFromWishlistSchema } from "../schemas"
import { removeFromWishlist } from "../services/wishlist.service"

// Usunięcie produktu z listy życzeń zalogowanego klienta albo admina (R2, R6, R8): sesja przed walidacją,
// potem serwis, na końcu odświeżenie /account/wishlist (R9). Sukces bez danych: toast tylko przy błędzie (D3).
export async function removeFromWishlistAction(
  input: RemoveFromWishlistInput,
): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    const session = await requireRole(["CUSTOMER", "ADMIN"])
    const data = removeFromWishlistSchema.parse(input)

    await removeFromWishlist(session.user.id, data.productId)

    revalidatePath(ROUTES.ACCOUNT_WISHLIST)
    return null
  })
}
