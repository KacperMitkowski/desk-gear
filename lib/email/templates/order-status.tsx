import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components"

import { formatVariantAttributes } from "@/features/cart/format-variant-attributes"
import type { OrderView } from "@/features/orders/types"
import { createLocaleTranslator } from "@/i18n/translator"

import { Address, MUTED, SECTION_TITLE, TEXT } from "./order-confirmation"

export type OrderStatusEmailStatus = "SHIPPED" | "DELIVERED"

type OrderStatusEmailProps = {
  order: OrderView
  status: OrderStatusEmailStatus
  // Bezwzględny adres zamówienia w koncie; null dla zamówienia gościa (bez przycisku).
  orderUrl: string | null
}

// Klucze tekstów maila danego statusu w `orders.statusEmail.*`.
export function orderStatusEmailKey(status: OrderStatusEmailStatus): string {
  return status === "SHIPPED" ? "orders.statusEmail.shipped" : "orders.statusEmail.delivered"
}

// Mail o wysyłce albo doręczeniu zamówienia: układ jak w potwierdzeniu, ale bez cen, sum i faktury.
export function OrderStatusEmail({ order, status, orderUrl }: OrderStatusEmailProps) {
  // Język zamówienia, nie język żądania admina, który zmienia status (R8).
  const locale = order.locale
  const t = createLocaleTranslator(locale)
  const key = orderStatusEmailKey(status)

  return (
    <Html lang={locale}>
      <Head />
      <Preview>{t(`${key}.preview`, { orderNumber: order.orderNumber })}</Preview>
      <Body style={{ backgroundColor: "#f4f4f5", fontFamily: "Arial, sans-serif", margin: 0 }}>
        <Container
          style={{ backgroundColor: "#ffffff", margin: "24px auto", maxWidth: 480, padding: 24 }}
        >
          <Heading as="h1" style={{ fontSize: 22, margin: "0 0 16px" }}>
            {t(`${key}.heading`)}
          </Heading>
          <Text style={TEXT}>{t(`${key}.sentence`)}</Text>
          <Text style={TEXT}>
            {t("orders.confirmationEmail.orderNumber", { orderNumber: order.orderNumber })}
          </Text>

          <Heading as="h2" style={SECTION_TITLE}>
            {t("orders.confirmationEmail.itemsTitle")}
          </Heading>
          {order.items.map((item) => {
            const attributes = formatVariantAttributes(item.attributes, t)
            return (
              <Section key={item.id} style={{ margin: "0 0 12px" }}>
                <Text style={{ ...TEXT, fontWeight: 700 }}>{item.productName}</Text>
                {attributes && <Text style={MUTED}>{attributes}</Text>}
                <Text style={MUTED}>
                  {t("orders.confirmationEmail.quantity", { quantity: item.quantity })}
                </Text>
              </Section>
            )
          })}

          <Heading as="h2" style={SECTION_TITLE}>
            {t("orders.confirmationEmail.shippingAddress")}
          </Heading>
          <Address address={order.shippingAddress} locale={locale} />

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
