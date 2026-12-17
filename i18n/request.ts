import { cookies, headers } from "next/headers"
import { getRequestConfig } from "next-intl/server"

import { isLocale, LOCALE_COOKIE, resolveLocale } from "./locale"
import { messages, messagesEn } from "./messages"

type MessageTree = { [key: string]: string | MessageTree }

// Klucze EN zgłoszone już w tym procesie: ostrzeżenie raz na klucz, nie przy każdym żądaniu.
const warnedKeys = new Set<string>()

// Panel admina jest tylko po polsku (D2): jego brak w EN nie jest luką tłumaczenia.
const NAMESPACES_WITHOUT_EN = new Set(["admin"])

// Nakłada komunikaty EN na PL: brakujący klucz EN zostaje tekstem PL (R9), a `t.has` widzi go jak w PL (D5).
// Dla każdego klucza PL bez odpowiednika w EN zapisuje ostrzeżenie z nazwą klucza.
function overlayEnglish(
  pl: MessageTree,
  en: MessageTree | undefined,
  path: string[] = [],
): MessageTree {
  const result: MessageTree = {}
  for (const [key, plValue] of Object.entries(pl)) {
    const keyPath = [...path, key]
    const enValue = en?.[key]
    if (typeof plValue === "string") {
      if (typeof enValue === "string") {
        result[key] = enValue
      } else {
        warnMissingEnglish(keyPath)
        result[key] = plValue
      }
    } else {
      result[key] = overlayEnglish(
        plValue,
        typeof enValue === "object" ? enValue : undefined,
        keyPath,
      )
    }
  }
  return result
}

function warnMissingEnglish(keyPath: string[]) {
  if (NAMESPACES_WITHOUT_EN.has(keyPath[0] ?? "")) return
  const key = keyPath.join(".")
  if (warnedKeys.has(key)) return
  warnedKeys.add(key)
  console.warn(`[i18n] Brak tłumaczenia EN dla klucza "${key}": pokazuję tekst PL.`)
}

export default getRequestConfig(async ({ requestLocale }) => {
  // `requestLocale` (język żądany wprost, np. przez panel admina, D2) ma pierwszeństwo przed ciasteczkiem i nagłówkiem;
  // wartość spoza obsługiwanych języków jest pomijana.
  const requested = await requestLocale
  const cookieStore = await cookies()
  const headerStore = await headers()
  const locale = isLocale(requested)
    ? requested
    : resolveLocale({
        cookie: cookieStore.get(LOCALE_COOKIE)?.value,
        acceptLanguage: headerStore.get("accept-language"),
      })

  return {
    locale,
    messages:
      locale === "en"
        ? overlayEnglish(messages as MessageTree, messagesEn as MessageTree)
        : (messages as MessageTree),
    // Klucz nieobecny w PL i EN zwraca sam klucz (domyślny fallback next-intl), jak dotychczasowe `t()` (R10),
    // ale bez błędu w konsoli: domyślne `onError` zapisuje MISSING_MESSAGE przez `console.error`.
    onError: (error) => {
      if (error.code !== "MISSING_MESSAGE") console.error(error)
    },
  }
})
