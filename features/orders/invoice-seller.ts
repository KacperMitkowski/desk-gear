import type { Locale } from "@/i18n/locale"

// Notka pod danymi sprzedawcy mówi, że sklep jest demonstracyjny, więc PDF nie udaje prawdziwej faktury; jest w języku
// zamówienia (R10.4, R12). Angielską notkę pisze build, a użytkownik sprawdza ją w PR (D9).
export const INVOICE_SELLER_NOTES: Record<Locale, string> = {
  pl: "Sklep demonstracyjny, dokument nie jest fakturą w rozumieniu przepisów",
  en: "Demo shop, this document is not an invoice within the meaning of the law",
}

// Sprzedawca na fakturze (R10, D5): stałe w jednym pliku kodu, nie w zmiennych środowiskowych; te same w obu językach.
export const INVOICE_SELLER = {
  name: "Desk Gear sp. z o.o.",
  street: "ul. Przykładowa 1",
  postalCity: "00-001 Warszawa",
  vatId: "5252248481",
} as const
