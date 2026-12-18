import type { Locale } from "@/i18n/locale"

import type { Money } from "./types"

// Waluta jest zawsze PLN; język wybiera tylko zapis (R1, R3).
const INTL_LOCALES: Record<Locale, string> = { pl: "pl-PL", en: "en-GB" }

const formatters: Record<Locale, Intl.NumberFormat> = {
  pl: new Intl.NumberFormat(INTL_LOCALES.pl, { style: "currency", currency: "PLN" }),
  en: new Intl.NumberFormat(INTL_LOCALES.en, { style: "currency", currency: "PLN" }),
}

// Formatuje wartość pieniężną do prezentacji: formatMoney("249.00", "pl") → "249,00 zł", "en" → "PLN 249.00".
// Konwersja na number TYLKO tutaj (warstwa prezentacji) — arytmetyka pieniężna idzie na Decimal w services.
// Język jest wymagany (D1): pominięcie wykrywa tsc.
export function formatMoney(value: Money, locale: Locale): string {
  return formatters[locale].format(Number(value))
}
