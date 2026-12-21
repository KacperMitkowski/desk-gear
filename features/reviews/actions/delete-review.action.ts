"use server"

import { revalidatePath } from "next/cache"

import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { requireRole } from "@/lib/auth/require-role"
import { ROUTES } from "@/lib/routes"

import { deleteReviewSchema, type DeleteReviewInput } from "../schemas"
import { deleteReview } from "../services/review.service"

// Usunięcie własnej opinii po potwierdzeniu w oknie z bloku „Twoja opinia” (R6, R7, R14): sesja przed walidacją (gość
// to UNAUTHORIZED), serwis z regułami R14 i na końcu odświeżenie strony produktu, żeby autor zamiast bloku zobaczył
// formularz nowej opinii (jest nadal uprawniony). Sukces bez danych.
export async function deleteReviewAction(input: DeleteReviewInput): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    const session = await requireRole(["CUSTOMER", "ADMIN"])
    const data = deleteReviewSchema.parse(input)

    await deleteReview({ id: session.user.id, role: session.user.role }, data)

    revalidatePath(`${ROUTES.PRODUCTS}/${data.productSlug}`)
    return null
  })
}
