import { useTranslations } from "next-intl"

import { formatCountry } from "../format-country"
import type { OrderAddress } from "../types"

// Wpis „Adres dostawy” na liście danych zamówienia (R14): para dt/dd, więc stoi wewnątrz listy `dl` strony zamówienia.
export function OrderShippingAddress({ address }: { address: OrderAddress }) {
  const t = useTranslations()
  return (
    <>
      <dt className="text-sm leading-5 text-muted-foreground">
        {t("orders.details.shippingAddress")}
      </dt>
      <dd className="text-base leading-6">
        <address className="not-italic">
          <p>{address.fullName}</p>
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
