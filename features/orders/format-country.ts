// Kraj zamówienia jest w bazie zapisany jako „Polska” (D4); do wyświetlenia tłumaczy go tłumacz danego języka.
const STORED_POLAND = "Polska"

// Każda inna zapisana wartość kraju wraca bez zmian (R19).
export function formatCountry(country: string, t: (key: string) => string): string {
  return country === STORED_POLAND ? t("orders.details.address.countryPoland") : country
}
