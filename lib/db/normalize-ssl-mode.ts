const ALIASES = ["prefer", "require", "verify-ca"]

// pg/pg-connection-string ostrzega, że sslmode 'prefer'/'require'/'verify-ca' to dziś aliasy
// 'verify-full', a w przyszłym majorze (pg v9) przyjmą słabszą semantykę libpq. Normalizujemy je
// do jawnego 'verify-full', żeby: (1) zachować OBECNE (ściślejsze) zachowanie po aktualizacji pg,
// bez cichej zmiany semantyki SSL, (2) uciszyć SECURITY WARNING (pojawia się w dev overlay przy
// pierwszym zapytaniu do DB). Jeśli kiedyś potrzebna będzie luźniejsza semantyka (encrypt bez
// weryfikacji certu), użyć w URL `uselibpqcompat=true&sslmode=require`: wtedy nic nie zmieniamy.
export function normalizeSslMode(connectionString: string): string {
  const url = new URL(connectionString)
  if (url.searchParams.get("uselibpqcompat") === "true") return connectionString
  if (!ALIASES.includes(url.searchParams.get("sslmode") ?? "")) return connectionString
  url.searchParams.set("sslmode", "verify-full")
  return url.toString()
}
