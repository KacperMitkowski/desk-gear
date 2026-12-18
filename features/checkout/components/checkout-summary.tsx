import { useLocale, useTranslations } from "next-intl"
import { useId } from "react"

import { useErrorTranslator } from "@/components/form/use-error-translator"
import { Button } from "@/components/ui/button"
import { formatVariantAttributes } from "@/features/cart/format-variant-attributes"
import type { Cart } from "@/features/cart/types"
import type { PlaceOrderInput } from "@/features/orders/schemas"
import type { Locale } from "@/i18n/locale"
import { formatMoney } from "@/lib/money/format"
import { toMoney } from "@/lib/money/types"

// Kurier jest jedyną metodą dostawy i kosztuje 0 zł (R13).
const SHIPPING_COST = toMoney("0.00")

// Blok wpisanych danych z przyciskiem „Zmień”; nagłówek bloku opisuje przycisk, więc nazwa przycisku zostaje „Zmień” (R13, D8).
function SummaryBlock({
  title,
  onEdit,
  children,
}: {
  title: string
  onEdit: () => void
  children: React.ReactNode
}) {
  const t = useTranslations()
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h3 id={titleId} className="text-sm font-medium leading-5 text-muted-foreground">
          {title}
        </h3>
        {children}
      </div>
      <Button type="button" variant="outline" size="sm" aria-describedby={titleId} onClick={onEdit}>
        {t("checkout.summary.edit")}
      </Button>
    </section>
  )
}

// Dane faktury do pokazania na Podsumowaniu: NIP i kod pocztowy już w postaci wyświetlanej (R3-R5).
export type CheckoutInvoice = {
  companyName: string
  vatId: string
  line1: string
  line2?: string | undefined
  postalCode: string
  city: string
}

// Krok Podsumowanie (R13, D5, D8, D13): pozycje koszyka, kwoty oraz wpisane dane z „Zmień” do ich kroków.
// `invoice`: dane faktury albo null, gdy zamówienie jest bez faktury (R1, R7).
export function CheckoutSummary({
  cart,
  email,
  address,
  invoice,
  onEditContact,
  onEditAddress,
  onEditInvoice,
}: {
  cart: Cart
  email: string
  address: PlaceOrderInput["shippingAddress"]
  invoice: CheckoutInvoice | null
  onEditContact: () => void
  onEditAddress: () => void
  onEditInvoice: () => void
}) {
  const t = useTranslations()
  const locale = useLocale() as Locale
  const translate = useErrorTranslator()
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-2">
        <h3 className="text-base font-medium leading-6">{t("checkout.summary.items")}</h3>
        <ul className="divide-y border-y">
          {cart.items.map((item) => {
            const attributes = formatVariantAttributes(item.attributes, translate)
            return (
              <li key={item.id} className="flex items-start justify-between gap-4 py-4">
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="text-base font-medium leading-6">{item.productName}</p>
                  {attributes && (
                    <p className="text-sm leading-5 text-muted-foreground">{attributes}</p>
                  )}
                  <p className="text-sm leading-5 text-muted-foreground">
                    {t("checkout.summary.quantityPrice", {
                      quantity: item.quantity,
                      price: formatMoney(item.unitPrice, locale),
                    })}
                  </p>
                </div>
                <p className="shrink-0 text-base font-semibold leading-6 tabular-nums">
                  {formatMoney(item.lineTotal, locale)}
                </p>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="flex flex-col gap-2">
        <p className="flex justify-between gap-4 text-base leading-6">
          <span>{t("checkout.summary.subtotal")}</span>
          <span className="tabular-nums">{formatMoney(cart.total, locale)}</span>
        </p>
        <p className="text-right text-base leading-6 tabular-nums">
          {t("checkout.summary.shipping", { price: formatMoney(SHIPPING_COST, locale) })}
        </p>
        <p className="flex justify-between gap-4 pt-2 text-xl font-semibold leading-7">
          <span>{t("checkout.summary.total")}</span>
          <span className="tabular-nums">{formatMoney(cart.total, locale)}</span>
        </p>
      </div>

      <SummaryBlock title={t("checkout.summary.email")} onEdit={onEditContact}>
        <p className="break-all text-base leading-6">{email}</p>
      </SummaryBlock>

      <SummaryBlock title={t("checkout.summary.address")} onEdit={onEditAddress}>
        <address className="flex flex-col text-base leading-6 not-italic">
          <p>{address.fullName}</p>
          <p>{address.line1}</p>
          {address.line2 && <p>{address.line2}</p>}
          <p>{`${address.postalCode} ${address.city}`}</p>
          <p>{t("checkout.summary.country")}</p>
        </address>
      </SummaryBlock>

      {invoice && (
        <SummaryBlock title={t("checkout.summary.invoice")} onEdit={onEditInvoice}>
          <address className="flex flex-col text-base leading-6 not-italic">
            <p>{invoice.companyName}</p>
            <p>{t("checkout.summary.vatId", { vatId: invoice.vatId })}</p>
            <p>{invoice.line1}</p>
            {invoice.line2 && <p>{invoice.line2}</p>}
            <p>{`${invoice.postalCode} ${invoice.city}`}</p>
            <p>{t("checkout.summary.country")}</p>
          </address>
        </SummaryBlock>
      )}
    </div>
  )
}
