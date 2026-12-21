"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { setReviewVisibility } from "@/features/reviews/services/review.service"
import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { requireRole } from "@/lib/auth/require-role"
import { ROUTES } from "@/lib/routes"

const setReviewVisibilitySchema = z.object({
  reviewId: z.uuid(),
  hidden: z.boolean(),
})

// Strona produktu w sklepie: akcja zna id opinii, nie slug produktu, więc odświeża wzorzec trasy.
const PRODUCT_PAGE_PATTERN = `${ROUTES.PRODUCTS}/[slug]`

// Ukrycie („hidden: true”) albo przywrócenie („hidden: false”) opinii przez administratora (R8, R11, D1, D3, D6): rola
// ADMIN przed wszystkim (gość to UNAUTHORIZED, zalogowany nie-admin FORBIDDEN, nic się nie zmienia), bez potwierdzenia.
// Po zapisie odświeża listę w panelu oraz stronę produktu i listę produktów, żeby sklep od razu pominął ukrytą opinię
// albo znów ją pokazał (R12). Sukces bez danych.
export async function setReviewVisibilityAction(input: {
  reviewId: string
  hidden: boolean
}): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    await requireRole(["ADMIN"])
    const { reviewId, hidden } = setReviewVisibilitySchema.parse(input)

    await setReviewVisibility(reviewId, hidden)

    revalidatePath(ROUTES.ADMIN_REVIEWS)
    revalidatePath(PRODUCT_PAGE_PATTERN, "page")
    revalidatePath(ROUTES.PRODUCTS)
    return null
  })
}
