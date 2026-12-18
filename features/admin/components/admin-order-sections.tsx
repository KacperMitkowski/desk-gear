"use client"

// Sekcje zamówienia wspólne ze sklepem, wystawione panelowi przez granicę kliencką. W komponencie serwerowym ich
// `useTranslations` czyta język żądania (ciasteczko sklepu), a po tej stronie granicy polski provider z
// app/admin/layout.tsx. `setRequestLocale("pl")` na stronie nie wystarcza: root layout wcześniej woła `getLocale()`,
// co ustala konfigurację next-intl na całe żądanie.
export { OrderInvoiceEntry } from "@/features/orders/components/order-invoice-entry"
export { OrderItems } from "@/features/orders/components/order-items"
export { OrderShippingAddress } from "@/features/orders/components/order-shipping-address"
export { OrderSummary } from "@/features/orders/components/order-summary"
