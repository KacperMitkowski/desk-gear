import { cookies } from "next/headers"

import { auth } from "@/lib/auth/auth"
import { GUEST_CART_COOKIE } from "@/lib/cart/guest-cookie"

import type { CartContext } from "./types"

// Kontekst koszyka bieżącego żądania (R1): userId z sesji albo token z cookie gościa.
export async function getCartContext(): Promise<CartContext> {
  const session = await auth()
  const userId = session?.user?.id
  if (userId) return { kind: "user", userId }

  const cookieStore = await cookies()
  return { kind: "guest", guestToken: cookieStore.get(GUEST_CART_COOKIE)?.value ?? null }
}
