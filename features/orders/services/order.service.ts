import { notFound } from "next/navigation"
import { z } from "zod"

import { prisma } from "@/lib/db/prisma"
import { Prisma, type OrderStatus } from "@/lib/generated/prisma"
import { warsawDayRange } from "@/lib/date/warsaw-day-week-start"
import { AppErrors } from "@/lib/errors/app-error"

import {
  createInvoice,
  createPendingOrder,
  createStatusChange,
  decrementStock,
  deleteCart,
  findCartLines,
  findOrderByNumber,
  findOrderForAdmin,
  findOrderInvoiceRequired,
  findOrderStatus,
  findOrdersByUserId,
  findOrdersForAdmin,
  lockCart,
  lockVariants,
  nextInvoiceSequenceValue,
  nextOrderSequenceValue,
  returnItemsToStock,
  updateOrderStatus,
  type OrderTx,
} from "../repositories/order.repository"
import type { AdminOrderFilters } from "../admin-order-filters"
import { ADMIN_ORDERS_PAGE_SIZE, ORDERS_PAGE_SIZE } from "../constants"
import { isTransitionAllowed } from "../transitions"
import { buildInvoiceNumber, warsawSaleDate } from "./invoice-number"
import { buildOrderNumber } from "./order-number"
import type { CartContext } from "@/features/cart/types"
import type {
  AdminOrderListPage,
  AdminOrderView,
  ChangeStatusOptions,
  ChangeStatusOutcome,
  OrderListPage,
  OrderView,
  OrderViewer,
  PlaceOrderInput,
  PlaceOrderResult,
} from "../types"

// Jedyna droga zmiany statusu zamówienia (R3). Bez roli: sprawdzają ją akcje (R6, D3).
// Przejście spoza tabeli R1 -> ORDER_INVALID_STATUS_TRANSITION (D4); brak zamówienia -> notFound() (D6).
// Z `tx` działa w transakcji wołającego (R4), bez niej otwiera własną; zmiana i wiersz historii (R5)
// zapisują się razem albo wcale. Anulowanie zwraca też ilości pozycji na stan (R10, D7), w tej samej transakcji.
export async function changeStatus(
  orderId: string,
  toStatus: OrderStatus,
  options: ChangeStatusOptions = {},
): Promise<ChangeStatusOutcome> {
  const { changedById = null, reason = null, tx } = options
  if (tx) return applyStatusChange(tx, orderId, toStatus, changedById, reason)
  return prisma.$transaction((ownTx) =>
    applyStatusChange(ownTx, orderId, toStatus, changedById, reason),
  )
}

async function applyStatusChange(
  tx: OrderTx,
  orderId: string,
  toStatus: OrderStatus,
  changedById: string | null,
  reason: string | null,
): Promise<ChangeStatusOutcome> {
  const fromStatus = await findOrderStatus(tx, orderId)
  if (!fromStatus) notFound()
  if (
    !isTransitionAllowed(fromStatus, toStatus) ||
    !(await updateOrderStatus(tx, orderId, fromStatus, toStatus))
  ) {
    throw AppErrors.orderInvalidStatusTransition(fromStatus, toStatus)
  }
  await createStatusChange(tx, { orderId, fromStatus, toStatus, changedById, reason })
  if (toStatus === "CANCELLED") await returnItemsToStock(tx, orderId)
  if (toStatus === "PAID") await issueInvoiceIfRequired(tx, orderId)
  return { status: toStatus }
}

// Faktura przy każdej zmianie na PAID, z webhooka i od admina (R1, D1), tylko dla zamówienia z `invoiceRequired`
// (R3). Numer z `invoice_number_seq` i rekord powstają w transakcji zmiany statusu: błąd zapisu cofa też zmianę
// na PAID i wiersz historii (R2). Data sprzedaży to dzień wystawienia w Europe/Warsaw (R4).
async function issueInvoiceIfRequired(tx: OrderTx, orderId: string): Promise<void> {
  if (!(await findOrderInvoiceRequired(tx, orderId))) return
  const issuedAt = new Date()
  const number = buildInvoiceNumber(issuedAt, await nextInvoiceSequenceValue(tx))
  await createInvoice(tx, { orderId, number, issuedAt, saleDate: warsawSaleDate(issuedAt) })
}

// Składa zamówienie z koszyka ctx w jednej transakcji (R1): blokada koszyka (R12), blokada wariantów
// w rosnącej kolejności id (R13), zamówienie PENDING z jednym wierszem historii (R4), zmniejszenie stanów
// i usunięcie koszyka (R11). Zamówienie zostaje PENDING: na PAID zmienia je dopiero płatność albo admin.
// Każdy błąd wycofuje całość.
// Bez roli i bez walidacji danych wejściowych: to robią akcje checkoutu (D1).
export async function placeOrder(
  ctx: CartContext,
  input: PlaceOrderInput,
): Promise<PlaceOrderResult> {
  return prisma.$transaction(async (tx) => {
    const target =
      ctx.kind === "user"
        ? ctx
        : ctx.guestToken
          ? { kind: "guest" as const, guestToken: ctx.guestToken }
          : null
    const cartId = target ? await lockCart(tx, target) : null
    const lines = cartId ? await findCartLines(tx, cartId) : []
    if (!cartId || lines.length === 0) throw AppErrors.cartEmpty()

    const locked = await lockVariants(
      tx,
      lines.map((line) => line.variantId),
    )
    const lockedById = new Map(locked.map((variant) => [variant.id, variant]))
    // Każda pozycja wobec swojego zablokowanego wiersza, rosnąco po id wariantu (R9): pierwsza
    // niedostępna przerywa transakcję, więc nic się nie zapisuje (R3). Nieaktywny produkt ma
    // dostępne 0 bez względu na stan (R10, D11).
    for (const line of lines) {
      const available = line.productActive ? lockedById.get(line.variantId)!.stockQuantity : 0
      if (!line.productActive || available < line.quantity) {
        throw AppErrors.orderItemUnavailable(line.productName, available, line.quantity)
      }
    }
    const items = lines.map((line) => ({
      variantId: line.variantId,
      quantity: line.quantity,
      unitPrice: lockedById.get(line.variantId)!.priceGross,
      productNameSnapshot: line.productName,
      variantAttributesSnapshot: line.attributes as Prisma.InputJsonValue,
    }))

    // Kwoty na Decimal (R6): suma pozycji, dostawa i razem bez udziału floatów.
    const subtotal = items.reduce(
      (sum, item) => sum.plus(item.unitPrice.times(item.quantity)),
      new Prisma.Decimal(0),
    )
    const shipping = new Prisma.Decimal(input.shippingCost)
    const createdAt = new Date()
    const orderNumber = buildOrderNumber(createdAt, await nextOrderSequenceValue(tx))

    const orderId = await createPendingOrder(tx, {
      orderNumber,
      userId: ctx.kind === "user" ? ctx.userId : null,
      email: input.email,
      subtotal,
      shipping,
      total: subtotal.plus(shipping),
      shippingMethod: input.shippingMethod,
      shippingAddress: input.shippingAddress,
      billingAddress: input.billingAddress,
      invoiceRequired: input.invoiceRequired,
      vatId: input.vatId,
      locale: input.locale,
      createdAt,
      items,
    })
    for (const item of items) await decrementStock(tx, item.variantId, item.quantity)
    await deleteCart(tx, cartId)
    return { orderId, orderNumber }
  })
}

// Zamówienie dla strony podziękowania (R17, D4): zalogowany widzi je tylko po `userId`, gość tylko gdy cookie
// zamówienia niesie ten numer. Każdy inny przypadek (nieznany numer, cudze zamówienie, brak albo obce cookie,
// zalogowany przy zamówieniu gościa) kończy się tym samym `notFound()`, więc nie zdradza, czy zamówienie istnieje.
// Strona szczegółów w koncie (/account/orders/[orderNumber]) woła to tylko z widzem `user`: cookie gościa
// nigdy nie daje tam dostępu (R2).
export async function getOrderForViewer(
  orderNumber: string,
  viewer: OrderViewer,
): Promise<OrderView> {
  if (viewer.kind === "guest" && viewer.cookieOrderNumber !== orderNumber) notFound()
  const order = await findOrderByNumber(orderNumber)
  if (!order) notFound()
  if (viewer.kind === "user" && order.userId !== viewer.userId) notFound()
  return order
}

// Zamówienie dla strony szczegółów w panelu admina (R1, R2, R4, D2): każde istniejące zamówienie bez względu na to,
// kto pyta (rolę pilnuje panel); nieznany numer -> notFound(). Obok `getOrderForViewer`, który zostaje bez zmian.
export async function getOrderForAdmin(orderNumber: string): Promise<AdminOrderView> {
  const order = await findOrderForAdmin(orderNumber)
  if (!order) notFound()
  return order
}

// Numer strony z adresu (R11): tak samo jak na liście produktów - nie liczba całkowita >= 1 daje stronę 1.
const pageSchema = z.coerce.number().int().min(1).catch(1)

// Strona historii zamówień zalogowanego klienta (R6, R10-R12): tylko jego zamówienia, od najnowszego.
// `rawPage` to surowa wartość parametru `page`. Strona za ostatnią zwraca `page > pageCount` i puste
// pozycje, jak lista produktów: przekierowanie na ostatnią stronę robi wołający.
export async function listOrdersForUser(userId: string, rawPage?: string): Promise<OrderListPage> {
  const page = pageSchema.parse(rawPage)
  const { items, total } = await findOrdersByUserId(userId, {
    skip: (page - 1) * ORDERS_PAGE_SIZE,
    take: ORDERS_PAGE_SIZE,
  })
  return { items, total, page, pageCount: Math.max(1, Math.ceil(total / ORDERS_PAGE_SIZE)) }
}

// Strona listy zamówień w panelu admina (R2-R5): wszystkie zamówienia, od najnowszego, po 20. `filters.page` jest już
// zwalidowane (parseAdminOrderFilters). Strona za ostatnią zwraca `page > pageCount` i puste pozycje: przekierowanie
// na ostatnią stronę robi wołący (R5).
export async function listOrdersForAdmin(filters: AdminOrderFilters): Promise<AdminOrderListPage> {
  const { items, total } = await findOrdersForAdmin({
    skip: (filters.page - 1) * ADMIN_ORDERS_PAGE_SIZE,
    take: ADMIN_ORDERS_PAGE_SIZE,
    status: filters.status,
    placedFrom: filters.from ? warsawDayRange(filters.from).start : undefined,
    placedBefore: filters.to ? warsawDayRange(filters.to).end : undefined,
    search: filters.q,
  })
  return {
    items,
    total,
    page: filters.page,
    pageCount: Math.max(1, Math.ceil(total / ADMIN_ORDERS_PAGE_SIZE)),
  }
}
