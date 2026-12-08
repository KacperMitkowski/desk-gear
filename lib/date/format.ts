const LOCALE = "pl-PL"
const TIME_ZONE = "Europe/Warsaw"

const dateParts = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

// Składamy wynik z części, nie z gotowego stringa Intl: format "dd.MM.yyyy" nie zależy od wersji ICU.
function partsOf(value: Date): Record<string, string> {
  const parts: Record<string, string> = {}
  for (const { type, value: part } of dateParts.formatToParts(value)) parts[type] = part
  return parts
}

// formatDate(new Date("2026-03-05T23:30:00Z")) → "06.03.2026" (czas Europe/Warsaw).
export function formatDate(value: Date): string {
  const p = partsOf(value)
  return `${p.day}.${p.month}.${p.year}`
}

// formatDateTime(new Date("2026-07-01T10:05:00Z")) → "01.07.2026, 12:05" (czas Europe/Warsaw).
export function formatDateTime(value: Date): string {
  const p = partsOf(value)
  return `${p.day}.${p.month}.${p.year}, ${p.hour}:${p.minute}`
}
