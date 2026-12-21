"use server"

import { revalidatePath } from "next/cache"

import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { requireRole } from "@/lib/auth/require-role"
import { ROUTES } from "@/lib/routes"

import { updateReviewSchema, type UpdateReviewInput } from "../schemas"
import { updateReview } from "../services/review.service"

// Zmiana własnej opinii z bloku „Twoja opinia” (R1, R4, R8, R14): sesja przed walidacją (gość to UNAUTHORIZED), potem
// walidacja oceny i tekstu jak przy nowej opinii (błędy pól), serwis z regułami R14 i na końcu odświeżenie strony
// produktu, żeby blok pokazał zmienioną opinię z pierwotną datą. Sukces bez danych.
export async function updateReviewAction(input: UpdateReviewInput): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    const session = await requireRole(["CUSTOMER", "ADMIN"])
    const data = updateReviewSchema.parse(input)

    await updateReview({ id: session.user.id, role: session.user.role }, data)

    revalidatePath(`${ROUTES.PRODUCTS}/${data.productSlug}`)
    return null
  })
}
