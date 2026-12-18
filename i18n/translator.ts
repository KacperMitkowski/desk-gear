import { createTranslator } from "next-intl"

import type { Locale } from "./locale"
import { messages, messagesEn } from "./messages"

// Zgodne z typem `Translate` z lib/validation/resolve-error-message.ts.
export type LocaleTranslator = (key: string, params?: Record<string, unknown>) => string

type MessageTree = { [key: string]: string | MessageTree }

// Kody błędów next-intl, po których tłumacz zwraca sam klucz (R7): brak klucza albo klucz wskazujący na obiekt.
const SILENT_ERROR_CODES = new Set(["MISSING_MESSAGE", "INSUFFICIENT_PATH"])

// EN nałożone na PL: klucz nieobecny w EN (np. panel admina, D2) zostaje tekstem PL.
function overlay(pl: MessageTree, en: MessageTree | undefined): MessageTree {
  const result: MessageTree = {}
  for (const [key, plValue] of Object.entries(pl)) {
    const enValue = en?.[key]
    if (typeof plValue === "string") {
      result[key] = typeof enValue === "string" ? enValue : plValue
    } else {
      result[key] = overlay(plValue, typeof enValue === "object" ? enValue : undefined)
    }
  }
  return result
}

const cache = new Map<Locale, LocaleTranslator>()

/**
 * Synchroniczny tłumacz z jawnie podanym językiem (D4): działa poza żądaniem
 * (maile, faktura PDF, pozycje Stripe, strony serwerowe panelu admina), bez `next-intl/server`.
 * Brakujący klucz i klucz wskazujący na obiekt zwracają sam klucz, bez błędu w konsoli (R7).
 */
export function createLocaleTranslator(locale: Locale): LocaleTranslator {
  const cached = cache.get(locale)
  if (cached) return cached

  const translator = createTranslator({
    locale,
    messages:
      locale === "en"
        ? overlay(messages as MessageTree, messagesEn as MessageTree)
        : (messages as MessageTree),
    onError: (error) => {
      if (!SILENT_ERROR_CODES.has(error.code)) console.error(error)
    },
  }) as unknown as LocaleTranslator

  cache.set(locale, translator)
  return translator
}
