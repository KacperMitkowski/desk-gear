import type { OrderAddress, OrderInvoice } from "./types"

// Faktura widoku zamówienia z trzech zapisanych wartości (R8, D1). Zamówienie bez faktury albo z faktury
// niekompletnej (brak NIP-u lub adresu, D3) nie ma faktury: `null`.
export function toOrderInvoice(stored: {
  invoiceRequired: boolean
  vatId: string | null
  billingAddress: OrderAddress | null
}): OrderInvoice | null {
  const { invoiceRequired, vatId, billingAddress } = stored
  if (!invoiceRequired || !vatId || !billingAddress) return null
  return { vatId, billingAddress }
}
