const TIME_ZONE = "Europe/Warsaw"
const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
const WEEKDAY_FROM_MONDAY: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
}

const wallClock = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  weekday: "short",
  hourCycle: "h23",
})

// Kalendarzowa data i godzina w Europe/Warsaw dla danej chwili (części z Intl, bez date-fns-tz).
function warsawParts(instant: Date) {
  const parts: Record<string, string> = {}
  for (const { type, value } of wallClock.formatToParts(instant)) parts[type] = value
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: parts.weekday,
  }
}

// Chwila 00:00 Europe/Warsaw podanej daty kalendarzowej. Zmiana czasu w Polsce wypada o 01:00 UTC
// (02:00/03:00 lokalnie), więc północ nigdy nie jest nieistniejąca ani dwuznaczna: dokładnie jedno
// z przesunięć UTC+1 / UTC+2 daje na zegarze Warszawy 00:00 tej daty.
function warsawMidnight(year: number, month: number, day: number): Date {
  const utcMidnight = Date.UTC(year, month - 1, day)
  for (const offsetHours of [1, 2]) {
    const candidate = new Date(utcMidnight - offsetHours * HOUR_MS)
    const p = warsawParts(candidate)
    if (p.year === year && p.month === month && p.day === day && p.hour === 0 && p.minute === 0) {
      return candidate
    }
  }
  throw new Error(`Brak północy Europe/Warsaw dla daty ${year}-${month}-${day}`)
}

// startOfWarsawDay(new Date("2026-07-15T10:00:00Z")) → 2026-07-14T22:00:00.000Z (00:00 czasu Warszawy).
export function startOfWarsawDay(now: Date): Date {
  const { year, month, day } = warsawParts(now)
  return warsawMidnight(year, month, day)
}

// startOfWarsawWeek(new Date("2026-07-15T10:00:00Z")) → 2026-07-12T22:00:00.000Z (poniedziałek 13.07 00:00).
export function startOfWarsawWeek(now: Date): Date {
  const { year, month, day, weekday } = warsawParts(now)
  const monday = new Date(
    Date.UTC(year, month - 1, day) - (WEEKDAY_FROM_MONDAY[weekday ?? ""] ?? 0) * DAY_MS,
  )
  return warsawMidnight(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate())
}
