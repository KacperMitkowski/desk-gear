import { cookies } from "next/headers"

// Cookie koszyka gościa (D13): losowy UUID wskazujący Cart.guestToken.
export const GUEST_CART_COOKIE = "__dg_guest_cart"

// Rolling TTL 30 dni (D3): licznik biegnie od każdej mutacji koszyka.
export const GUEST_CART_TTL_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000
const DAY_SECONDS = 24 * 60 * 60

export const GUEST_CART_TTL_MS = GUEST_CART_TTL_DAYS * DAY_MS

// Opcje do `cookies().set(GUEST_CART_COOKIE, token, guestCartCookieOptions(env))` (flaga secure tylko na produkcji).
export function guestCartCookieOptions(nodeEnv: string | undefined) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: nodeEnv === "production",
    maxAge: GUEST_CART_TTL_DAYS * DAY_SECONDS,
  }
}

// Zapis cookie gościa z opcjami z `guestCartCookieOptions`: wspólny dla akcji koszyka, które przedłużają TTL (R24).
export async function setGuestCartCookie(token: string): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.set(GUEST_CART_COOKIE, token, guestCartCookieOptions(process.env.NODE_ENV))
}

// Skasowanie cookie gościa po scaleniu koszyka przy logowaniu (D7); ścieżka jak przy zapisie.
export async function clearGuestCartCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete({ name: GUEST_CART_COOKIE, path: "/" })
}
