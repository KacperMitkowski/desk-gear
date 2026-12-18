import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components"

import { formatVariantAttributes } from "@/features/cart/format-variant-attributes"
import type { OrderAddress, OrderView } from "@/features/orders/types"
import { createLocaleTranslator } from "@/i18n/translator"
import { formatDateTime } from "@/lib/date/format"
import { formatMoney } from "@/lib/money/format"
import { toMoney } from "@/lib/money/types"
import { Prisma } from "@/lib/generated/prisma"

type OrderConfirmationEmailProps = {
  order: OrderView
  // Bezwzględny adres zamówienia w koncie; null dla zamówienia gościa (bez przycisku).
  orderUrl: string | null
  // Numer faktury, której PDF jest w załączniku maila; null lub brak, gdy załącznika nie ma (bez zdania o fakturze).
  invoiceNumber?: string | null
}

export const TEXT = { fontSize: 15, lineHeight: "22px", margin: "0 0 4px" }
export const MUTED = { ...TEXT, color: "#71717a", fontSize: 14, lineHeight: "20px" }
export const SECTION_TITLE = { fontSize: 16, margin: "24px 0 8px" }

export function Address({ address }: { address: OrderAddress }) {
  const t = createLocaleTranslator("pl")
  return (
    <>
      <Text style={TEXT}>{address.fullName}</Text>
      <Text style={TEXT}>{address.line1}</Text>
      {address.line2 && <Text style={TEXT}>{address.line2}</Text>}
      <Text style={TEXT}>
        {t("orders.details.address.postalCity", {
          postalCode: address.postalCode,
          city: address.city,
        })}
      </Text>
      <Text style={TEXT}>{address.country}</Text>
    </>
  )
}

// Mail z potwierdzeniem zamówienia (R4): tylko tekst, bez zdjęć produktów (R7). Style inline jak w mailu resetu hasła.
export function OrderConfirmationEmail({
  order,
  orderUrl,
  invoiceNumber,
}: OrderConfirmationEmailProps) {
  const t = createLocaleTranslator("pl")
  const shippingMethodKey = `orders.details.shippingMethods.${order.shippingMethod}`
  const shippingMethodLabel = t(shippingMethodKey)

  return (
    <Html lang="pl">
      <Head />
      <Preview>{t("orders.confirmationEmail.preview", { orderNumber: order.orderNumber })}</Preview>
      <Body style={{ backgroundColor: "#f4f4f5", fontFamily: "Arial, sans-serif", margin: 0 }}>
        <Container
          style={{ backgroundColor: "#ffffff", margin: "24px auto", maxWidth: 480, padding: 24 }}
        >
          <Heading as="h1" style={{ fontSize: 22, margin: "0 0 16px" }}>
            {t("orders.confirmationEmail.heading")}
          </Heading>
          {invoiceNumber && (
            <Text style={{ ...TEXT, margin: "0 0 16px" }}>
              {t("orders.confirmationEmail.invoiceAttached", { invoiceNumber })}
            </Text>
          )}
          <Text style={TEXT}>
            {t("orders.confirmationEmail.orderNumber", { orderNumber: order.orderNumber })}
          </Text>
          <Text style={TEXT}>
            {t("orders.confirmationEmail.placedAt", {
              date: formatDateTime(order.createdAt, "pl"),
            })}
          </Text>

          <Heading as="h2" style={SECTION_TITLE}>
            {t("orders.confirmationEmail.itemsTitle")}
          </Heading>
          {order.items.map((item) => {
            const attributes = formatVariantAttributes(item.attributes, t)
            const lineTotal = toMoney(new Prisma.Decimal(item.unitPrice).times(item.quantity))
            return (
              <Section key={item.id} style={{ margin: "0 0 12px" }}>
                <Text style={{ ...TEXT, fontWeight: 700 }}>{item.productName}</Text>
                {attributes && <Text style={MUTED}>{attributes}</Text>}
                <Text style={MUTED}>
                  {t("orders.confirmationEmail.quantity", { quantity: item.quantity })}
                </Text>
                <Text style={MUTED}>
                  {t("orders.confirmationEmail.unitPrice", {
                    price: formatMoney(item.unitPrice, "pl"),
                  })}
                </Text>
                <Text style={TEXT}>
                  {t("orders.confirmationEmail.lineTotal", { price: formatMoney(lineTotal, "pl") })}
                </Text>
              </Section>
            )
          })}

          <Hr style={{ borderColor: "#e4e4e7", margin: "16px 0" }} />
          <Text style={TEXT}>
            {t("orders.confirmationEmail.subtotal", { price: formatMoney(order.subtotal, "pl") })}
          </Text>
          <Text style={TEXT}>
            {t("orders.confirmationEmail.shipping", {
              method:
                shippingMethodLabel === shippingMethodKey
                  ? order.shippingMethod
                  : shippingMethodLabel,
              price: formatMoney(order.shipping, "pl"),
            })}
          </Text>
          <Text style={{ ...TEXT, fontSize: 17, fontWeight: 700 }}>
            {t("orders.confirmationEmail.total", { price: formatMoney(order.total, "pl") })}
          </Text>

          <Heading as="h2" style={SECTION_TITLE}>
            {t("orders.confirmationEmail.shippingAddress")}
          </Heading>
          <Address address={order.shippingAddress} />

          {order.invoice && (
            <>
              <Heading as="h2" style={SECTION_TITLE}>
                {t("orders.confirmationEmail.invoice")}
              </Heading>
              <Text style={TEXT}>{t("orders.details.vatId", { vatId: order.invoice.vatId })}</Text>
              <Address address={order.invoice.billingAddress} />
            </>
          )}

          {orderUrl && (
            <Section style={{ margin: "24px 0 0" }}>
              <Button
                href={orderUrl}
                style={{
                  backgroundColor: "#18181b",
                  borderRadius: 6,
                  color: "#ffffff",
                  fontSize: 15,
                  padding: "12px 20px",
                }}
              >
                {t("orders.confirmationEmail.button")}
              </Button>
            </Section>
          )}
        </Container>
      </Body>
    </Html>
  )
}
