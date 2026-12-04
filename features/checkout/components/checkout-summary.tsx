import { useId } from "react"

import { Button } from "@/components/ui/button"
import { formatVariantAttributes } from "@/features/cart/format-variant-attributes"
import type { Cart } from "@/features/cart/types"
import type { PlaceOrderInput } from "@/features/orders/schemas"
import { t } from "@/i18n/translate"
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

// Krok Podsumowanie (R13, D5, D8, D13): pozycje koszyka, kwoty oraz wpisane dane z „Zmień” do ich kroków.
export function CheckoutSummary({
  cart,
  email,
  address,
  onEditContact,
  onEditAddress,
}: {
  cart: Cart
  email: string
  address: PlaceOrderInput["shippingAddress"]
  onEditContact: () => void
  onEditAddress: () => void
}) {
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-2">
        <h3 className="text-base font-medium leading-6">{t("checkout.summary.items")}</h3>
        <ul className="divide-y border-y">
          {cart.items.map((item) => {
            const attributes = formatVariantAttributes(item.attributes)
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
                      price: formatMoney(item.unitPrice),
                    })}
                  </p>
                </div>
                <p className="shrink-0 text-base font-semibold leading-6 tabular-nums">
                  {formatMoney(item.lineTotal)}
                </p>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="flex flex-col gap-2">
        <p className="flex justify-between gap-4 text-base leading-6">
          <span>{t("checkout.summary.subtotal")}</span>
          <span className="tabular-nums">{formatMoney(cart.total)}</span>
        </p>
        <p className="text-right text-base leading-6 tabular-nums">
          {t("checkout.summary.shipping", { price: formatMoney(SHIPPING_COST) })}
        </p>
        <p className="flex justify-between gap-4 pt-2 text-xl font-semibold leading-7">
          <span>{t("checkout.summary.total")}</span>
          <span className="tabular-nums">{formatMoney(cart.total)}</span>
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
    </div>
  )
}
