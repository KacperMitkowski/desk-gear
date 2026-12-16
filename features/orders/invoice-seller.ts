// Sprzedawca na fakturze (R10, D5): stałe w jednym pliku kodu, nie w zmiennych środowiskowych. Dopisek pod danymi
// mówi, że sklep jest demonstracyjny, więc PDF nie udaje prawdziwej faktury.
export const INVOICE_SELLER = {
  name: "Desk Gear sp. z o.o.",
  street: "ul. Przykładowa 1",
  postalCity: "00-001 Warszawa",
  vatId: "5252248481",
  note: "Sklep demonstracyjny, dokument nie jest fakturą w rozumieniu przepisów",
} as const
