import { cookies } from "next/headers"

// Cookie gościa z numerem ostatnio złożonego zamówienia (R13, D4, D8): upoważnia do strony podziękowania.
// Trzyma tylko jeden numer, więc kolejne zamówienie nadpisuje poprzedni i odświeża 24 godziny.
export const ORDER_COOKIE = "__dg_order"

export const ORDER_COOKIE_TTL_SECONDS = 24 * 60 * 60

// Opcje do `cookies().set(ORDER_COOKIE, orderNumber, orderCookieOptions(env))` (flaga secure tylko na produkcji).
export function orderCookieOptions(nodeEnv: string | undefined) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: nodeEnv === "production",
    maxAge: ORDER_COOKIE_TTL_SECONDS,
  }
}

export async function setOrderCookie(orderNumber: string): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.set(ORDER_COOKIE, orderNumber, orderCookieOptions(process.env.NODE_ENV))
}
