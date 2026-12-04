import type { OrderStatus, Prisma } from "@/lib/generated/prisma"
import type { Money } from "@/lib/money/types"

// Opcje zmiany statusu (R2, R4, R6): bez `changedById` zmiana jest systemowa (null w historii);
// `tx` to transakcja z zewnątrz (np. tworzenie zamówienia), bez niej serwis otwiera własną.
export type ChangeStatusOptions = {
  changedById?: string
  reason?: string
  tx?: Prisma.TransactionClient
}

// Wynik zmiany statusu (D2): nowy status, bez ponownego odczytu z bazy.
export type ChangeStatusOutcome = {
  status: OrderStatus
}

// Adres zamówienia (D1): pola zapisywane bez walidacji formatu; walidację robi checkout (#47).
export type OrderAddress = {
  fullName: string
  line1: string
  line2?: string
  city: string
  postalCode: string
  country: string
}

// Wejście `placeOrder` (D1, D3): kwoty w `Money`, dane zapisywane tak, jak przyszły.
export type PlaceOrderInput = {
  email: string
  shippingMethod: string
  shippingCost: Money
  shippingAddress: OrderAddress
  billingAddress?: OrderAddress
  invoiceRequired: boolean
  vatId?: string
}

// Wynik `placeOrder` (D2): tylko to, czego potrzebuje przekierowanie na podziękowanie.
export type PlaceOrderResult = {
  orderId: string
  orderNumber: string
}
