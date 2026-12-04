import { Prisma, type OrderStatus } from "@/lib/generated/prisma"

export type OrderTx = Prisma.TransactionClient

// Bieżący status zamówienia; brak zamówienia -> null.
export async function findOrderStatus(tx: OrderTx, orderId: string): Promise<OrderStatus | null> {
  const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true } })
  return order?.status ?? null
}

// Jedyne miejsce zapisu statusu zamówienia (R3). Warunek na poprzedni status sprawia, że równoległa
// zmiana nie nadpisze cudzej po cichu: false, gdy zamówienie nie ma już statusu `from`.
export async function updateOrderStatus(
  tx: OrderTx,
  orderId: string,
  from: OrderStatus,
  to: OrderStatus,
): Promise<boolean> {
  const { count } = await tx.order.updateMany({
    where: { id: orderId, status: from },
    data: { status: to },
  })
  return count > 0
}

export async function createStatusChange(
  tx: OrderTx,
  data: {
    orderId: string
    fromStatus: OrderStatus
    toStatus: OrderStatus
    changedById: string | null
    reason: string | null
  },
): Promise<void> {
  await tx.orderStatusChange.create({ data })
}

// Zwraca na stan ilości ze wszystkich pozycji zamówienia (R10); pozycje tego samego wariantu sumują się.
// `increment` liczy po stronie bazy, więc równoległa zmiana stocku nie ginie.
export async function returnItemsToStock(tx: OrderTx, orderId: string): Promise<void> {
  const totals = await tx.orderItem.groupBy({
    by: ["variantId"],
    where: { orderId },
    _sum: { quantity: true },
    // Rosnąco po id, jak blokady wariantów w placeOrder: równoległe anulowania i składanie
    // zamówień blokują wiersze w tej samej kolejności, więc się nie zakleszczą.
    orderBy: { variantId: "asc" },
  })
  for (const { variantId, _sum } of totals) {
    await tx.productVariant.update({
      where: { id: variantId },
      data: { stockQuantity: { increment: _sum.quantity ?? 0 } },
    })
  }
}

// --- Składanie zamówienia z koszyka (placeOrder): wszystko w transakcji serwisu. ---

export type CartTarget = { kind: "user"; userId: string } | { kind: "guest"; guestToken: string }

// Blokuje wiersz koszyka właściciela do końca transakcji (R12) i zwraca jego id; brak koszyka -> null.
// Zapis `updatedAt` to blokada jak w touch koszyka: równoległe złożenie z tego samego koszyka czeka,
// a po zdjęciu blokady nie znajdzie już koszyka.
export async function lockCart(tx: OrderTx, target: CartTarget): Promise<string | null> {
  const [cart] = await tx.cart.updateManyAndReturn({
    where: target.kind === "user" ? { userId: target.userId } : { guestToken: target.guestToken },
    data: { updatedAt: new Date() },
    select: { id: true },
  })
  return cart?.id ?? null
}

export type CartLine = {
  variantId: string
  quantity: number
  productName: string
  productActive: boolean
  attributes: Prisma.JsonValue
}

// Pozycje koszyka rosnąco po id wariantu, razem z nazwą produktu i atrybutami do snapshotów (R5)
// oraz aktywnością produktu do sprawdzenia dostępności (R9).
export async function findCartLines(tx: OrderTx, cartId: string): Promise<CartLine[]> {
  const items = await tx.cartItem.findMany({
    where: { cartId },
    orderBy: { variantId: "asc" },
    select: {
      variantId: true,
      quantity: true,
      variant: {
        select: { attributes: true, product: { select: { name: true, isActive: true } } },
      },
    },
  })
  return items.map((item) => ({
    variantId: item.variantId,
    quantity: item.quantity,
    productName: item.variant.product.name,
    productActive: item.variant.product.isActive,
    attributes: item.variant.attributes,
  }))
}

export type LockedVariant = { id: string; stockQuantity: number; priceGross: Prisma.Decimal }

// `SELECT ... FOR UPDATE` wariantów w rosnącej kolejności id, żeby dwie transakcje o tych samych
// wariantach nie zakleszczyły się (R13). Cena wraca jako tekst i staje się Decimal bez straty.
export async function lockVariants(tx: OrderTx, variantIds: string[]): Promise<LockedVariant[]> {
  const rows = await tx.$queryRaw<Array<{ id: string; stock: number; price: string }>>`
    SELECT id::text AS id, stock_quantity AS stock, price_gross::text AS price
    FROM product_variant
    WHERE id = ANY(${variantIds}::uuid[])
    ORDER BY id ASC
    FOR UPDATE`
  return rows.map((row) => ({
    id: row.id,
    stockQuantity: row.stock,
    priceGross: new Prisma.Decimal(row.price),
  }))
}

// Następna wartość sekwencji numerów zamówień (R7).
export async function nextOrderSequenceValue(tx: OrderTx): Promise<number> {
  const [row] = await tx.$queryRaw<Array<{ value: string }>>`
    SELECT nextval('order_number_seq')::text AS value`
  return Number(row!.value)
}

export type NewOrder = {
  orderNumber: string
  userId: string | null
  email: string
  subtotal: Prisma.Decimal
  shipping: Prisma.Decimal
  total: Prisma.Decimal
  shippingMethod: string
  shippingAddress: Prisma.InputJsonValue
  billingAddress?: Prisma.InputJsonValue
  invoiceRequired: boolean
  vatId?: string
  createdAt: Date
  items: Array<{
    variantId: string
    quantity: number
    unitPrice: Prisma.Decimal
    productNameSnapshot: string
    variantAttributesSnapshot: Prisma.InputJsonValue
  }>
}

// Zamówienie PENDING z pozycjami i wierszem historii `null -> PENDING` (R4); zwraca id.
export async function createPendingOrder(tx: OrderTx, order: NewOrder): Promise<string> {
  const { items, ...fields } = order
  const created = await tx.order.create({
    data: {
      ...fields,
      status: "PENDING",
      items: { create: items },
      statusChanges: { create: { fromStatus: null, toStatus: "PENDING" } },
    },
    select: { id: true },
  })
  return created.id
}

// Zmniejsza stan wariantu o ilość z koszyka (R11); `decrement` liczy baza, CHECK >= 0 pilnuje dołu.
export async function decrementStock(
  tx: OrderTx,
  variantId: string,
  quantity: number,
): Promise<void> {
  await tx.productVariant.update({
    where: { id: variantId },
    data: { stockQuantity: { decrement: quantity } },
  })
}

// Usuwa koszyk razem z pozycjami (kaskada cart_item) (R11).
export async function deleteCart(tx: OrderTx, cartId: string): Promise<void> {
  await tx.cart.delete({ where: { id: cartId } })
}
