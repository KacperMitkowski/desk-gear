import type { OrderAddress, OrderInvoice } from "./types"

// Faktura widoku zamówienia z zapisanych wartości (R8, D1) i numeru z rekordu faktury (R19). Zamówienie bez faktury
// albo z faktury niekompletnej (brak NIP-u lub adresu, D3) nie ma faktury: `null`. Numer jest `null`, gdy rekordu
// faktury nie ma (zamówienie PENDING, albo opłacone przed wdrożeniem faktur, R21).
export function toOrderInvoice(stored: {
  invoiceRequired: boolean
  vatId: string | null
  billingAddress: OrderAddress | null
  invoiceNumber: string | null
}): OrderInvoice | null {
  const { invoiceRequired, vatId, billingAddress, invoiceNumber } = stored
  if (!invoiceRequired || !vatId || !billingAddress) return null
  return { vatId, billingAddress, number: invoiceNumber }
}
