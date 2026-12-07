import { cookies } from "next/headers"

import { env } from "@/env"

import { signOrderCookie, verifyOrderCookie } from "./order-cookie-signature"

// Cookie gościa z numerem ostatnio złożonego zamówienia (R13, D4, D8): upoważnia do strony podziękowania.
// Trzyma tylko jeden numer, więc kolejne zamówienie nadpisuje poprzedni i odświeża 24 godziny.
// Wartość jest podpisana (order-cookie-signature.ts): bez podpisu każdy mógłby wpisać cudzy, kolejny numer.
export const ORDER_COOKIE = "__dg_order"

export const ORDER_COOKIE_TTL_SECONDS = 24 * 60 * 60

// Opcje do `cookies().set(ORDER_COOKIE, value, orderCookieOptions(env))` (flaga secure tylko na produkcji).
export function orderCookieOptions(nodeEnv: string | undefined) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: nodeEnv === "production",
    maxAge: ORDER_COOKIE_TTL_SECONDS,
  }
}

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000)
}

export async function setOrderCookie(orderNumber: string): Promise<void> {
  const cookieStore = await cookies()
  const value = signOrderCookie(
    orderNumber,
    nowSeconds() + ORDER_COOKIE_TTL_SECONDS,
    env.AUTH_SECRET,
  )
  cookieStore.set(ORDER_COOKIE, value, orderCookieOptions(process.env.NODE_ENV))
}

// Numer zamówienia z cookie tylko wtedy, gdy podpis i termin są ważne; inaczej null.
export async function readOrderCookie(): Promise<string | null> {
  const cookieStore = await cookies()
  return verifyOrderCookie(cookieStore.get(ORDER_COOKIE)?.value, nowSeconds(), env.AUTH_SECRET)
}
