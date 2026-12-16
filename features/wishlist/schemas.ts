import { z } from "zod"

// Wejście addToWishlistAction (R2): productId to UUID; istnienie produktu sprawdza serwis (R7.3).
export const addToWishlistSchema = z.object({
  productId: z.uuid(),
})

export type AddToWishlistInput = z.infer<typeof addToWishlistSchema>
