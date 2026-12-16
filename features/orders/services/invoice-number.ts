const YEAR_FORMAT = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw", year: "numeric" })
// en-CA formatuje datę jako YYYY-MM-DD.
const DATE_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Warsaw",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

// Numer faktury `FV/<rok>/<n>` (R6, D3): rok chwili wystawienia w Europe/Warsaw, `n` z sekwencji
// `invoice_number_seq` (bez zerowania co roku) dopełnione zerami do 4 cyfr; powyżej 9999 cyfr przybywa.
export function buildInvoiceNumber(issuedAt: Date, sequenceValue: number): string {
  const year = YEAR_FORMAT.format(issuedAt)
  return `FV/${year}/${String(sequenceValue).padStart(4, "0")}`
}

// Data sprzedaży (R4): dzień kalendarzowy chwili zmiany na PAID w Europe/Warsaw, jako północ UTC tego dnia,
// bo kolumna `sale_date` to DATE (bez czasu), a Prisma zapisuje z Date część UTC.
export function warsawSaleDate(paidAt: Date): Date {
  return new Date(`${DATE_FORMAT.format(paidAt)}T00:00:00Z`)
}
