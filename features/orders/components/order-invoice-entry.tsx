import { useTranslations } from "next-intl"

import type { OrderStatus } from "@/lib/generated/prisma"
import { Button } from "@/components/ui/button"
import { ROUTES } from "@/lib/routes"

import { formatCountry } from "../format-country"
import type { OrderInvoice } from "../types"

// Wpis „Faktura” na liście danych zamówienia (R9, R10, R19-R21): z wystawioną fakturą numer i link pobrania PDF,
// nad firmą, NIP-em i adresem do faktury z zapisanego zamówienia; dla zamówienia PENDING komunikat, że faktura
// powstanie po opłaceniu; dla zamówienia z danymi faktury bez rekordu faktury (opłaconego przed wdrożeniem) tylko
// dane nabywcy. Bez faktury nie renderuje nic. Zwraca parę dt/dd, więc stoi wewnątrz listy `dl` strony zamówienia.
// Link to zwykły `<a>`, nie `next/link`: to pobranie pliku z route handlera, bez prefetchu.
export function OrderInvoiceEntry({
  invoice,
  orderNumber,
  status,
}: {
  invoice: OrderInvoice | null
  orderNumber: string
  status: OrderStatus
}) {
  const t = useTranslations()
  if (!invoice) return null
  const address = invoice.billingAddress

  return (
    <>
      <dt className="text-sm leading-5 text-muted-foreground">{t("orders.details.invoice")}</dt>
      <dd className="text-base leading-6">
        {invoice.number ? (
          <div className="mb-3">
            <p className="font-semibold">
              {t("orders.details.invoiceNumber", { number: invoice.number })}
            </p>
            <Button asChild variant="outline" size="lg" className="mt-2 h-11 px-4">
              <a href={ROUTES.ORDER_INVOICE(orderNumber)}>{t("orders.details.invoiceDownload")}</a>
            </Button>
          </div>
        ) : (
          status === "PENDING" && <p className="mb-3">{t("orders.details.invoicePending")}</p>
        )}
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
          <p>{formatCountry(address.country, t)}</p>
        </address>
      </dd>
    </>
  )
}
