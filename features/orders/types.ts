import type { OrderStatus, Prisma } from "@/lib/generated/prisma"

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
