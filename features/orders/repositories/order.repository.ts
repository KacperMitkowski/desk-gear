import type { Locale } from "@/i18n/locale"
import { prisma } from "@/lib/db/prisma"
import { Prisma, type OrderStatus } from "@/lib/generated/prisma"
import { toMoney } from "@/lib/money/types"

import { toOrderInvoice } from "../order-invoice"
import type {
  AdminOrderListItem,
  AdminOrderView,
  InvoiceRecord,
  OrderAddress,
  OrderListItem,
  OrderView,
} from "../types"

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

// Czy zamówienie chce faktury (`invoiceRequired`); brak zamówienia -> false.
export async function findOrderInvoiceRequired(tx: OrderTx, orderId: string): Promise<boolean> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: { invoiceRequired: true },
  })
  return order?.invoiceRequired ?? false
}

// Następna wartość sekwencji numerów faktur (R6, R7). `nextval` nie cofa się i nie powtarza nawet przy
// równoległych transakcjach, więc dwie płatności nie dostaną tej samej wartości.
export async function nextInvoiceSequenceValue(tx: OrderTx): Promise<number> {
  const [row] = await tx.$queryRaw<Array<{ value: string }>>`
    SELECT nextval('invoice_number_seq')::text AS value`
  return Number(row!.value)
}

// Rekord faktury zamówienia (R1, R4). Unikalne `order_id` i `number`: druga faktura tego samego zamówienia
// albo powtórzony numer kończą się błędem, który cofa transakcję zmiany statusu (R2).
export async function createInvoice(
  tx: OrderTx,
  data: { orderId: string; number: string; issuedAt: Date; saleDate: Date },
): Promise<void> {
  await tx.invoice.create({ data })
}

// Rekord faktury zamówienia do PDF (R5, R16): niezmienny po wystawieniu; zamówienie bez faktury -> null.
export async function findInvoiceByOrderId(orderId: string): Promise<InvoiceRecord | null> {
  return prisma.invoice.findUnique({
    where: { orderId },
    select: { number: true, issuedAt: true, saleDate: true },
  })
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
  // Język zamówienia (R1, R6): wymagany, żeby pominięcie zgłosił `tsc`.
  locale: Locale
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

// Zapisuje id ostatniej sesji Stripe Checkout zamówienia (R3, D4); nadpisuje poprzednie. Tylko w zamówieniu
// PENDING: gdy status zmienił się w międzyczasie (np. admin anulował), nic nie zapisuje i zwraca false.
export async function saveCheckoutSessionId(orderId: string, sessionId: string): Promise<boolean> {
  const { count } = await prisma.order.updateMany({
    where: { id: orderId, status: "PENDING" },
    data: { stripeCheckoutSessionId: sessionId },
  })
  return count === 1
}

// Numer zamówienia o tym id; brak zamówienia -> null.
export async function findOrderNumberById(tx: OrderTx, orderId: string): Promise<string | null> {
  const order = await tx.order.findUnique({ where: { id: orderId }, select: { orderNumber: true } })
  return order?.orderNumber ?? null
}

export type LockedOrder = {
  orderNumber: string
  status: OrderStatus
  stripeCheckoutSessionId: string | null
}

// `SELECT ... FOR UPDATE` wiersza zamówienia do końca transakcji; brak zamówienia -> null. Równoległa zmiana
// statusu (np. opłacenie) albo zapis nowej sesji Checkout czeka na zatwierdzenie, więc odczytany status i id
// ostatniej sesji zostają prawdziwe aż do zapisu zmiany w tej transakcji.
export async function lockOrder(tx: OrderTx, orderId: string): Promise<LockedOrder | null> {
  const [row] = await tx.$queryRaw<
    Array<{ orderNumber: string; status: OrderStatus; sessionId: string | null }>
  >`
    SELECT order_number AS "orderNumber", status::text AS status,
      stripe_checkout_session_id AS "sessionId"
    FROM "order"
    WHERE id = ${orderId}::uuid
    FOR UPDATE`
  if (!row) return null
  return {
    orderNumber: row.orderNumber,
    status: row.status,
    stripeCheckoutSessionId: row.sessionId,
  }
}

// Zapisuje zdarzenie Stripe jako przetworzone (R6); true tylko przy nowym wierszu. ON CONFLICT DO NOTHING:
// gdy wiersz już jest, zwraca false bez błędu, a równoległy zapis tego samego id czeka na zatwierdzenie
// pierwszej transakcji i dopiero wtedy zwraca false, więc powtórzone zdarzenie nie przejdzie drugi raz.
export async function createProcessedStripeEvent(tx: OrderTx, eventId: string): Promise<boolean> {
  const { count } = await tx.processedStripeEvent.createMany({
    data: { stripeEventId: eventId },
    skipDuplicates: true,
  })
  return count === 1
}

// Zamówienie po numerze razem z pozycjami (snapshoty), czasem utworzenia i historią statusów (R18, D1); nieznany numer -> null. Tylko odczyt, bez
// sprawdzania, kto pyta: dostęp rozstrzyga serwis (R17). Decimal mapujemy na Money tutaj.
export async function findOrderByNumber(orderNumber: string): Promise<OrderView | null> {
  return findOrderView({ orderNumber })
}

// Zamówienie po id w tym samym kształcie co `findOrderByNumber` (mail o zmianie statusu zna tylko id); nieznane id -> null.
export async function findOrderById(orderId: string): Promise<OrderView | null> {
  return findOrderView({ id: orderId })
}

async function findOrderView(where: Prisma.OrderWhereUniqueInput): Promise<OrderView | null> {
  const order = await prisma.order.findUnique({
    where,
    select: {
      id: true,
      orderNumber: true,
      userId: true,
      email: true,
      status: true,
      locale: true,
      createdAt: true,
      shippingMethod: true,
      shippingAddress: true,
      billingAddress: true,
      invoiceRequired: true,
      vatId: true,
      invoice: { select: { number: true } },
      subtotal: true,
      shipping: true,
      total: true,
      statusChanges: {
        // Od najstarszej zmiany; przy równym czasie po id (uuid v7 rośnie w czasie).
        orderBy: [{ changedAt: "asc" }, { id: "asc" }],
        select: { toStatus: true, changedAt: true },
      },
      items: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          quantity: true,
          unitPrice: true,
          productNameSnapshot: true,
          variantAttributesSnapshot: true,
        },
      },
    },
  })
  if (!order) return null
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    email: order.email,
    status: order.status,
    // Inne wartości odrzuca CHECK `order_locale_check`.
    locale: order.locale as Locale,
    createdAt: order.createdAt,
    statusHistory: order.statusChanges.map((change) => ({
      status: change.toStatus,
      changedAt: change.changedAt,
    })),
    shippingMethod: order.shippingMethod,
    shippingAddress: order.shippingAddress as OrderAddress,
    invoice: toOrderInvoice({
      invoiceRequired: order.invoiceRequired,
      vatId: order.vatId,
      billingAddress: order.billingAddress as OrderAddress | null,
      invoiceNumber: order.invoice?.number ?? null,
    }),
    subtotal: toMoney(order.subtotal),
    shipping: toMoney(order.shipping),
    total: toMoney(order.total),
    items: order.items.map((item) => ({
      id: item.id,
      productName: item.productNameSnapshot,
      attributes: item.variantAttributesSnapshot as Record<string, unknown>,
      quantity: item.quantity,
      unitPrice: toMoney(item.unitPrice),
    })),
  }
}

// Zamówienie po numerze dla panelu admina (R1, R4, D2): własna droga odczytu obok `findOrderByNumber`, który zostaje bez zmian.
// Tylko odczyt, bez sprawdzania, kto pyta: rolę pilnuje panel. Zamiast `userId` zwraca `hasAccount`, a każdy wpis historii
// niesie e-mail autora zmiany (null dla zmiany systemowej i usuniętego autora); nieznany numer -> null.
export async function findOrderForAdmin(orderNumber: string): Promise<AdminOrderView | null> {
  const order = await prisma.order.findUnique({
    where: { orderNumber },
    select: {
      id: true,
      orderNumber: true,
      userId: true,
      email: true,
      status: true,
      locale: true,
      createdAt: true,
      shippingMethod: true,
      shippingAddress: true,
      billingAddress: true,
      invoiceRequired: true,
      vatId: true,
      invoice: { select: { number: true } },
      subtotal: true,
      shipping: true,
      total: true,
      statusChanges: {
        orderBy: [{ changedAt: "asc" }, { id: "asc" }],
        select: { toStatus: true, changedAt: true, changedBy: { select: { email: true } } },
      },
      items: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          quantity: true,
          unitPrice: true,
          productNameSnapshot: true,
          variantAttributesSnapshot: true,
        },
      },
    },
  })
  if (!order) return null
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    hasAccount: order.userId !== null,
    email: order.email,
    status: order.status,
    // Inne wartości odrzuca CHECK `order_locale_check`.
    locale: order.locale as Locale,
    createdAt: order.createdAt,
    statusHistory: order.statusChanges.map((change) => ({
      status: change.toStatus,
      changedAt: change.changedAt,
      authorEmail: change.changedBy?.email ?? null,
    })),
    shippingMethod: order.shippingMethod,
    shippingAddress: order.shippingAddress as OrderAddress,
    invoice: toOrderInvoice({
      invoiceRequired: order.invoiceRequired,
      vatId: order.vatId,
      billingAddress: order.billingAddress as OrderAddress | null,
      invoiceNumber: order.invoice?.number ?? null,
    }),
    subtotal: toMoney(order.subtotal),
    shipping: toMoney(order.shipping),
    total: toMoney(order.total),
    items: order.items.map((item) => ({
      id: item.id,
      productName: item.productNameSnapshot,
      attributes: item.variantAttributesSnapshot as Record<string, unknown>,
      quantity: item.quantity,
      unitPrice: toMoney(item.unitPrice),
    })),
  }
}

// Wycinek zamówień jednego użytkownika, od najnowszego, a przy równym `createdAt` malejąco po numerze (R6):
// kolejność jest wtedy jednoznaczna. Tylko zamówienia z tym `userId`: gości (userId null) i cudzych tu nie ma.
// `total` to liczba wszystkich zamówień użytkownika (do paginacji, R10). Decimal mapujemy na Money tutaj.
export async function findOrdersByUserId(
  userId: string,
  { skip, take }: { skip: number; take: number },
): Promise<{ items: OrderListItem[]; total: number }> {
  const where = { userId }
  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { orderNumber: "desc" }],
      skip,
      take,
      select: { orderNumber: true, createdAt: true, status: true, total: true },
    }),
    prisma.order.count({ where }),
  ])
  return {
    items: orders.map((order) => ({
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      status: order.status,
      total: toMoney(order.total),
    })),
    total,
  }
}

// Prisma buduje z `contains` wzorzec ILIKE, w którym „%” i „_” są znakami wieloznacznymi, a „\” znakiem ucieczki:
// poprzedzamy je „\”, żeby szukany tekst znaczył dokładnie siebie.
function escapeLikePattern(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&")
}

// Wycinek wszystkich zamówień dla panelu admina, od najnowszego, a przy równym `createdAt` malejąco po numerze (R3).
// `status` zawęża do zamówień w tym statusie (R6), `placedFrom` (włącznie) i `placedBefore` (wyłącznie) do zamówień
// złożonych w tym przedziale czasu (R7, R18: przedział odwrócony nie pasuje do niczego), a `search` do zamówień, których numer
// lub e-mail zawiera ten tekst, bez względu na wielkość liter (R8); wszystkie warunki łączą się przez AND (R9). `total` to liczba pasujących zamówień (do paginacji, R4). Decimal mapujemy na Money tutaj.
export async function findOrdersForAdmin({
  skip,
  take,
  status,
  placedFrom,
  placedBefore,
  search,
}: {
  skip: number
  take: number
  status?: OrderStatus
  placedFrom?: Date
  placedBefore?: Date
  search?: string
}): Promise<{ items: AdminOrderListItem[]; total: number }> {
  const where: Prisma.OrderWhereInput = {
    ...(status ? { status } : {}),
    ...(placedFrom || placedBefore
      ? {
          createdAt: {
            ...(placedFrom ? { gte: placedFrom } : {}),
            ...(placedBefore ? { lt: placedBefore } : {}),
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { orderNumber: { contains: escapeLikePattern(search), mode: "insensitive" } },
            { email: { contains: escapeLikePattern(search), mode: "insensitive" } },
          ],
        }
      : {}),
  }
  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { orderNumber: "desc" }],
      skip,
      take,
      select: { orderNumber: true, createdAt: true, email: true, status: true, total: true },
    }),
    prisma.order.count({ where }),
  ])
  return {
    items: orders.map((order) => ({
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      email: order.email,
      status: order.status,
      total: toMoney(order.total),
    })),
    total,
  }
}
