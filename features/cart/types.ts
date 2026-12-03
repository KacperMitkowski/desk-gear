import type { VariantAttributes } from "@/features/products/schemas"
import type { Money } from "@/lib/money/types"

// Kontekst koszyka (R1): zalogowany -> koszyk po userId, gość -> koszyk wskazany cookie.
// Zalogowany ignoruje cookie gościa (R2), więc przy userId guestToken jest zawsze null.
export type CartContext =
  | { kind: "user"; userId: string }
  | { kind: "guest"; guestToken: string | null }

// Pozycja koszyka ze stanu bazy; `available` rozstrzyga serwis (R9).
export type CartItemRow = {
  id: string
  variantId: string
  sku: string
  productName: string
  productSlug: string
  // Główne zdjęcie produktu; null gdy produkt go nie ma.
  image: { path: string; alt: string } | null
  attributes: VariantAttributes
  quantity: number
  unitPrice: Money
  stock: number
  productActive: boolean
}

export type CartRow = {
  id: string
  items: CartItemRow[]
}

// `lineTotal` = cena jednostkowa × ilość, także dla pozycji niedostępnej (R5).
export type CartItemView = CartItemRow & { available: boolean; lineTotal: Money }

// Koszyk do odczytu w komponentach serwerowych. `id` null = koszyk jeszcze nie istnieje (R5, R7).
export type Cart = {
  id: string | null
  items: CartItemView[]
  // Suma sztuk dostępnych pozycji (R8, D4).
  itemCount: number
  // Suma pozycji dostępnych, każdej pełną ilością z koszyka (R6, D2); pusty koszyk -> "0.00".
  total: Money
}

// Wynik dodania do koszyka: token koszyka gościa do zapisania w cookie (null dla zalogowanego, R2).
export type AddToCartOutcome = {
  guestToken: string | null
}

// Wynik zmiany ilości pozycji: token koszyka gościa do ponownego zapisu w cookie (R24); null dla zalogowanego.
export type UpdateCartItemOutcome = {
  guestToken: string | null
}
