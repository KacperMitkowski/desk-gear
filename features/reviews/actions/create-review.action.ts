"use server"

import { revalidatePath } from "next/cache"

import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { requireRole } from "@/lib/auth/require-role"
import { ROUTES } from "@/lib/routes"

import { createReviewSchema, type CreateReviewInput } from "../schemas"
import { createReview } from "../services/review.service"

// Zapis opinii z formularza na stronie produktu (R2-R4, R9, R10, D4): sesja przed walidacją (gość to
// UNAUTHORIZED), potem walidacja oceny i tekstu (błędy pól), serwis z regułami R9 i na końcu odświeżenie strony
// produktu, żeby autor zobaczył blok „Twoja opinia” zamiast formularza (R8, D9). Sukces bez danych.
export async function createReviewAction(input: CreateReviewInput): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    const session = await requireRole(["CUSTOMER", "ADMIN"])
    const data = createReviewSchema.parse(input)

    await createReview({ id: session.user.id, role: session.user.role }, data)

    revalidatePath(`${ROUTES.PRODUCTS}/${data.productSlug}`)
    return null
  })
}
