"use server"

import { cookies } from "next/headers"

import { isLocale, LOCALE_COOKIE } from "./locale"

// Ciasteczko języka ważne rok (R5): wybór przetrwa przeładowanie i nową sesję.
const LOCALE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365

// Jedyne miejsce, które zapisuje ciasteczko języka (R3, D9). Wartość przychodzi od klienta,
// więc nieznany język jest ignorowany, a ciasteczko zostaje bez zmian.
export async function setLocale(locale: string): Promise<void> {
  if (!isLocale(locale)) return

  const cookieStore = await cookies()
  cookieStore.set(LOCALE_COOKIE, locale, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
  })
}
