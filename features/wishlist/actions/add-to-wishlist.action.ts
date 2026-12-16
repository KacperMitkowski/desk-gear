"use server"

import { revalidatePath } from "next/cache"

import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { requireRole } from "@/lib/auth/require-role"
import { ROUTES } from "@/lib/routes"

import { type AddToWishlistInput, addToWishlistSchema } from "../schemas"
import { addToWishlist } from "../services/wishlist.service"

// Dodanie produktu do listy życzeń zalogowanego klienta albo admina (R2, R10): sesja przed walidacją,
// potem serwis, na końcu odświeżenie /account/wishlist, żeby powrót przyciskiem Wstecz nie pokazał starej listy.
// Sukces bez danych: toast tylko przy błędzie (D3).
export async function addToWishlistAction(input: AddToWishlistInput): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    const session = await requireRole(["CUSTOMER", "ADMIN"])
    const data = addToWishlistSchema.parse(input)

    await addToWishlist(session.user.id, data.productId)

    revalidatePath(ROUTES.ACCOUNT_WISHLIST)
    return null
  })
}
