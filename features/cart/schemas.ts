import { z } from "zod"

// Wejście addToCartAction (R11): variantId to UUID, ilość to liczba całkowita >= 1.
export const addToCartSchema = z.object({
  variantId: z.uuid(),
  quantity: z.number().int().min(1),
})

export type AddToCartInput = z.infer<typeof addToCartSchema>

// Wejście updateCartItemAction (R21): itemId to UUID, ilość to liczba całkowita >= 1.
export const updateCartItemSchema = z.object({
  itemId: z.uuid(),
  quantity: z.number().int().min(1),
})

export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>

// Wejście removeFromCartAction (R21): itemId to UUID.
export const removeFromCartSchema = z.object({
  itemId: z.uuid(),
})

export type RemoveFromCartInput = z.infer<typeof removeFromCartSchema>
