import { t } from "@/i18n/translate"

import type { OrderInvoice } from "../types"

// Wpis „Faktura” na liście danych zamówienia (R9, R10): firma, NIP i adres do faktury z zapisanego zamówienia.
// Bez faktury nie renderuje nic. Zwraca parę dt/dd, więc stoi wewnątrz listy `dl` strony zamówienia.
export function OrderInvoiceEntry({ invoice }: { invoice: OrderInvoice | null }) {
  if (!invoice) return null
  const address = invoice.billingAddress

  return (
    <>
      <dt className="text-sm leading-5 text-muted-foreground">{t("orders.details.invoice")}</dt>
      <dd className="text-base leading-6">
        <address className="not-italic">
          <p>{address.fullName}</p>
          <p>{t("orders.details.vatId", { vatId: invoice.vatId })}</p>
          <p>{address.line1}</p>
          {address.line2 && <p>{address.line2}</p>}
          <p>
            {t("orders.details.address.postalCity", {
              postalCode: address.postalCode,
              city: address.city,
            })}
          </p>
          <p>{address.country}</p>
        </address>
      </dd>
    </>
  )
}
