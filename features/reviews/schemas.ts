import { z } from "zod"

import {
  REVIEW_RATING_MAX,
  REVIEW_RATING_MIN,
  REVIEW_TEXT_MAX_LENGTH,
  REVIEW_TEXT_MIN_LENGTH,
} from "./constants"

// Tekst opinii (R4): przycięty z obu stron, potem 10-2000 znaków. Długość liczona w code pointach (emoji to jeden
// znak), jak `char_length` w CHECK bazy, a nie w jednostkach UTF-16 jak `.min()`/`.max()` Zoda. Kody `too_small`
// i `too_big` z `minimum`/`maximum` są te same, co przy `.min()`/`.max()`, więc formularz mapuje je jak zwykle.
const reviewTextSchema = z
  .string()
  .trim()
  .superRefine((text, ctx) => {
    const length = Array.from(text).length
    if (length < REVIEW_TEXT_MIN_LENGTH) {
      ctx.addIssue({
        code: "too_small",
        origin: "string",
        minimum: REVIEW_TEXT_MIN_LENGTH,
        inclusive: true,
        input: text,
      })
    } else if (length > REVIEW_TEXT_MAX_LENGTH) {
      ctx.addIssue({
        code: "too_big",
        origin: "string",
        maximum: REVIEW_TEXT_MAX_LENGTH,
        inclusive: true,
        input: text,
      })
    }
  })

// Pola formularza opinii (R3, R4, D2): ocena 1-5 i tekst; opinia nie ma tytułu.
export const reviewFormSchema = z.object({
  rating: z.number().int().min(REVIEW_RATING_MIN).max(REVIEW_RATING_MAX),
  text: reviewTextSchema,
})

export type ReviewFormInput = z.input<typeof reviewFormSchema>

// Wejście createReviewAction: pola formularza i slug produktu ze strony produktu (D4). Istnienie i aktywność
// produktu sprawdza serwis (R9.3).
export const createReviewSchema = reviewFormSchema.extend({
  productSlug: z.string().min(1),
})

export type CreateReviewInput = z.input<typeof createReviewSchema>
export type CreateReviewValues = z.output<typeof createReviewSchema>

// Wejście updateReviewAction: te same pola co przy zapisie nowej opinii (R1) i slug produktu ze strony produktu.
export const updateReviewSchema = createReviewSchema

export type UpdateReviewInput = z.input<typeof updateReviewSchema>
export type UpdateReviewValues = z.output<typeof updateReviewSchema>

// Wejście deleteReviewAction: sam slug produktu ze strony produktu; opinię wskazuje sesja (jedna na parę).
export const deleteReviewSchema = z.object({ productSlug: z.string().min(1) })

export type DeleteReviewInput = z.input<typeof deleteReviewSchema>
