import { z } from "zod"

// Wejście addToCartAction (R11): variantId to UUID, ilość to liczba całkowita >= 1.
export const addToCartSchema = z.object({
  variantId: z.uuid(),
  quantity: z.number().int().min(1),
})

export type AddToCartInput = z.infer<typeof addToCartSchema>
