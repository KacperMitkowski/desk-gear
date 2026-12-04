const YEAR_FORMAT = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw", year: "numeric" })

// Numer zamówienia `DG-<rok>-<n>` (R7): rok chwili utworzenia w Europe/Warsaw (D4), `n` z sekwencji
// `order_number_seq` dopełnione zerami do 4 cyfr; powyżej 9999 cyfr przybywa (D5).
export function buildOrderNumber(createdAt: Date, sequenceValue: number): string {
  const year = YEAR_FORMAT.format(createdAt)
  return `DG-${year}-${String(sequenceValue).padStart(4, "0")}`
}
