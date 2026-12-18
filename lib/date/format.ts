import type { Locale } from "@/i18n/locale"

const TIME_ZONE = "Europe/Warsaw"

const INTL_LOCALES: Record<Locale, string> = { pl: "pl-PL", en: "en-GB" }

function createFormatter(locale: Locale): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(INTL_LOCALES[locale], {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
}

const dateParts: Record<Locale, Intl.DateTimeFormat> = {
  pl: createFormatter("pl"),
  en: createFormatter("en"),
}

// Składamy wynik z części, nie z gotowego stringa Intl: format "dd.MM.yyyy" nie zależy od wersji ICU.
function partsOf(value: Date, locale: Locale): Record<string, string> {
  const parts: Record<string, string> = {}
  for (const { type, value: part } of dateParts[locale].formatToParts(value)) parts[type] = part
  return parts
}

// Pominięty język znaczy „pl” do czasu T8 (DoD.5), potem parametr staje się wymagany (D1).
// formatDate(new Date("2026-03-05T23:30:00Z"), "pl") → "06.03.2026", "en" → "06/03/2026" (czas Europe/Warsaw).
export function formatDate(value: Date, locale: Locale = "pl"): string {
  const p = partsOf(value, locale)
  return locale === "en" ? `${p.day}/${p.month}/${p.year}` : `${p.day}.${p.month}.${p.year}`
}

// formatDateTime(new Date("2026-07-01T10:05:00Z"), "pl") → "01.07.2026, 12:05", "en" → "01/07/2026, 12:05".
export function formatDateTime(value: Date, locale: Locale = "pl"): string {
  const p = partsOf(value, locale)
  return `${formatDate(value, locale)}, ${p.hour}:${p.minute}`
}
