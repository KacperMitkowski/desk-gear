// Język żądania sklepu (R2): ciasteczko `__dg_locale`, a bez niego nagłówek `Accept-Language`.
// Funkcje tylko czytają wartości — zapis ciasteczka należy wyłącznie do przełącznika (D9).

export const locales = ["pl", "en"] as const
export type Locale = (typeof locales)[number]

export const defaultLocale: Locale = "pl"

// Nazwa zgodna z istniejącymi ciasteczkami projektu (`__dg_guest_cart`, `__dg_order`).
export const LOCALE_COOKIE = "__dg_locale"

export function isLocale(value: string | null | undefined): value is Locale {
  return value === "pl" || value === "en"
}

type ResolveLocaleInput = {
  cookie?: string | null
  acceptLanguage?: string | null
}

export function resolveLocale({ cookie, acceptLanguage }: ResolveLocaleInput): Locale {
  if (isLocale(cookie)) return cookie
  return detectFromAcceptLanguage(acceptLanguage) ?? defaultLocale
}

// Z `Accept-Language` bierze język (pl/en, także z regionem) o najwyższej wadze `q`;
// przy równych wagach wygrywa wcześniejszy na liście. `q=0` oznacza „nie akceptuję”.
function detectFromAcceptLanguage(header: string | null | undefined): Locale | undefined {
  if (!header) return undefined

  let best: { locale: Locale; q: number } | undefined
  for (const part of header.split(",")) {
    const [tag = "", ...params] = part.trim().split(";")
    const primary = tag.trim().toLowerCase().split("-")[0]
    if (!isLocale(primary)) continue

    const q = parseQuality(params)
    if (q <= 0) continue
    if (!best || q > best.q) best = { locale: primary, q }
  }
  return best?.locale
}

function parseQuality(params: string[]): number {
  for (const param of params) {
    const [name = "", value] = param.trim().split("=")
    if (name.trim().toLowerCase() !== "q") continue
    const q = Number(value)
    return Number.isFinite(q) ? q : 0
  }
  return 1
}
