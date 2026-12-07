import type { OrderInvoice } from "@/features/orders/types"
import { t } from "@/i18n/translate"

// Wpis „Faktura” na liście danych zamówienia (R9, R10): firma, NIP i adres do faktury z zapisanego zamówienia.
// Bez faktury nie renderuje nic. Zwraca parę dt/dd, więc stoi wewnątrz listy `dl` strony podziękowania.
export function ThankYouInvoiceEntry({ invoice }: { invoice: OrderInvoice | null }) {
  if (!invoice) return null
  const address = invoice.billingAddress

  return (
    <>
      <dt className="text-sm leading-5 text-muted-foreground">{t("checkout.thankYou.invoice")}</dt>
      <dd className="text-base leading-6">
        <address className="not-italic">
          <p>{address.fullName}</p>
          <p>{t("checkout.thankYou.vatId", { vatId: invoice.vatId })}</p>
          <p>{address.line1}</p>
          {address.line2 && <p>{address.line2}</p>}
          <p>
            {t("checkout.thankYou.address.postalCity", {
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
