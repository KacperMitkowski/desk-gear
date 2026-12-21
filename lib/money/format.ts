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

const AMOUNT_OPTIONS = { minimumFractionDigits: 2, maximumFractionDigits: 2 }
const amountFormatters: Record<Locale, Intl.NumberFormat> = {
  pl: new Intl.NumberFormat(INTL_LOCALES.pl, AMOUNT_OPTIONS),
  en: new Intl.NumberFormat(INTL_LOCALES.en, AMOUNT_OPTIONS),
}

// Sama kwota, bez waluty, gdy walutę podaje nagłówek kolumny: formatAmount("1234.56", "en") → "1,234.56".
export function formatAmount(value: Money, locale: Locale): string {
  return amountFormatters[locale].format(Number(value))
}
