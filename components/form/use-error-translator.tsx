"use client"

import { useTranslations } from "next-intl"
import { useCallback } from "react"

import type { Translate } from "@/lib/validation/resolve-error-message"

/**
 * Tłumacz dla `resolveErrorMessage` (kaskada POZIOM 2/3): zwraca sam klucz, gdy tekstu pod kluczem nie ma.
 * Istnienie sprawdza `t.has` (D5), a nie porównanie wyniku z kluczem: brakujący klucz EN pokazuje tekst PL
 * (nakładka w i18n/request.ts), więc w „en" kaskada wybiera ten sam klucz co w „pl".
 * Węzeł będący obiektem (np. generyczny `errors.too_small` z wariantami po typie pola) nie jest tekstem:
 * liczy się jak brak, tak jak w dotychczasowym `t()`.
 */
export function useErrorTranslator(): Translate {
  const t = useTranslations()
  return useCallback(
    (key, params) => {
      if (!t.has(key) || typeof t.raw(key) !== "string") return key
      return t(key, params as Record<string, string | number | Date>)
    },
    [t],
  )
}
