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
  second: "numeric",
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
    second: Number(parts.second),
    weekday: parts.weekday,
  }
}

// Przesunięcie zegara Europe/Warsaw względem UTC w danej chwili (ms), także historyczne, np. +01:24 sprzed 1915.
function warsawOffsetAt(ms: number): number {
  const p = warsawParts(new Date(ms))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms
}

// Chwila 00:00 Europe/Warsaw podanej daty kalendarzowej. Przesunięcie czytane jest z Intl, więc działa dla każdej
// daty przyjętej przez parser filtrów (R17), nie tylko dla UTC+1/UTC+2: drugi krok poprawia przesunięcie, gdy
// zmiana czasu wypada między północą UTC a północą Warszawy. Gdy obie próby dają 00:00, wygrywa wcześniejsza chwila.
function warsawMidnight(year: number, month: number, day: number): Date {
  const utcMidnight = Date.UTC(year, month - 1, day)
  const first = utcMidnight - warsawOffsetAt(utcMidnight)
  const second = utcMidnight - warsawOffsetAt(first)
  for (const ms of [Math.min(first, second), Math.max(first, second)]) {
    const p = warsawParts(new Date(ms))
    if (p.year === year && p.month === month && p.day === day && p.hour === 0 && p.minute === 0) {
      return new Date(ms)
    }
  }
  return new Date(second)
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

// Zakres doby Europe/Warsaw dla dnia YYYY-MM-DD (R7): `start` to 00:00 tego dnia, `end` to 00:00 następnego (wyłączny),
// więc doba ze zmianą czasu (23 lub 25 godzin) też jest policzona w całości. Dzień musi być poprawną datą kalendarzową.
// warsawDayRange("2026-03-29") → { start: 2026-03-28T23:00:00.000Z, end: 2026-03-29T22:00:00.000Z }.
export function warsawDayRange(day: string): { start: Date; end: Date } {
  const [year = 0, month = 1, dayOfMonth = 1] = day.split("-").map(Number)
  const next = new Date(Date.UTC(year, month - 1, dayOfMonth + 1))
  return {
    start: warsawMidnight(year, month, dayOfMonth),
    end: warsawMidnight(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate()),
  }
}
