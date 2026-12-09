import type { OrderStatus } from "@/lib/generated/prisma"

// Tabela dozwolonych przejść statusu zamówienia (R1, D1): anulowanie do wysyłki, DELIVERED i CANCELLED
// są terminalne. Każda para spoza tabeli, także do tego samego statusu, jest niedozwolona.
const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ["PAID", "CANCELLED"],
  PAID: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
}

export function isTransitionAllowed(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to)
}

// Statusy, do których z `from` wolno przejść (R11): kolejność jak w tabeli, więc anulowanie jest ostatnie.
export function allowedTransitions(from: OrderStatus): readonly OrderStatus[] {
  return ALLOWED_TRANSITIONS[from]
}
