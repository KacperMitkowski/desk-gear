import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy; Stripe odpowiada MSW (tests/mocks/handlers.ts)
// na parze kluczy z tego pliku. Sesja (auth), cookies i revalidatePath są mockowane jak w cart-remove:
// next/headers nie działa w node-owym Vitest.
vi.hoisted(() => {
  process.env.STRIPE_SECRET_KEY = "sk_test_msw"
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_msw"
})

const session = vi.hoisted(() => ({ userId: null as string | null }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => (session.userId ? { user: { id: session.userId } } : null)),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

const cookieJar = vi.hoisted(() => ({ guestToken: undefined as string | undefined }))
const cookieSet = vi.hoisted(() => vi.fn())
const cookieDelete = vi.hoisted(() => vi.fn())
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === "__dg_guest_cart" && cookieJar.guestToken !== undefined
        ? { name, value: cookieJar.guestToken }
        : undefined,
    set: (name: string, value: string, options: unknown) => cookieSet(name, value, options),
    delete: (arg: unknown) => cookieDelete(arg),
  })),
}))

const revalidatePath = vi.hoisted(() => vi.fn())
vi.mock("next/cache", () => ({ revalidatePath }))

// Język żądania (D8): akcja czyta go z `getLocale()`, które wymaga konfiguracji żądania; test ustawia go sam.
const requestLocale = vi.hoisted(() => ({ value: "pl" as "pl" | "en" }))
vi.mock("next-intl/server", () => ({ getLocale: async () => requestLocale.value }))

import { placeOrderAction } from "@/features/orders/actions/place-order.action"
import { prisma } from "@/lib/db/prisma"
import { verifyOrderCookie } from "@/lib/orders/order-cookie-signature"

// Cookie zamówienia jest podpisane: numer odczytujemy tak jak strona podziękowania.
function orderNumberInCookie(value: string): string | null {
  return verifyOrderCookie(value, Math.floor(Date.now() / 1000), process.env.AUTH_SECRET!)
}

const CUSTOMER_EMAIL = "checkout-customer@desk-gear.test"
const ADMIN_EMAIL = "checkout-admin@desk-gear.test"
const ORDER_EMAIL = "checkout-order@desk-gear.test"
const PRODUCT_SLUG = "checkout-place-order-product"
const GUEST_TOKEN = "checkout-place-order-guest"
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const DAY_SECONDS = 24 * 60 * 60

const VALID_INPUT = {
  email: ORDER_EMAIL,
  shippingAddress: {
    fullName: "Jan Kowalski",
    line1: "ul. Testowa 1",
    city: "Warszawa",
    postalCode: "00-001",
  },
}

const userIds = { customer: "", admin: "" }
const variantIds = { a: "", b: "" }

async function purgeTestData() {
  await prisma.order.deleteMany({
    where: { email: { in: [ORDER_EMAIL, CUSTOMER_EMAIL, ADMIN_EMAIL] } },
  })
  await prisma.cart.deleteMany({
    where: {
      OR: [
        { guestToken: GUEST_TOKEN },
        { user: { email: { in: [CUSTOMER_EMAIL, ADMIN_EMAIL] } } },
        { items: { some: { variant: { product: { slug: PRODUCT_SLUG } } } } },
      ],
    },
  })
  await prisma.user.deleteMany({ where: { email: { in: [CUSTOMER_EMAIL, ADMIN_EMAIL] } } })
  await prisma.product.deleteMany({ where: { slug: PRODUCT_SLUG } })
}

beforeAll(async () => {
  await purgeTestData()
  const customer = await prisma.user.create({
    data: { email: CUSTOMER_EMAIL, passwordHash: "test-not-a-real-hash", role: "CUSTOMER" },
  })
  const admin = await prisma.user.create({
    data: { email: ADMIN_EMAIL, passwordHash: "test-not-a-real-hash", role: "ADMIN" },
  })
  userIds.customer = customer.id
  userIds.admin = admin.id
  const category = await prisma.category.findFirstOrThrow()
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Klawiatura checkout",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [
          { sku: "CHK-A", attributes: ATTRS, priceGross: "19.99", stockQuantity: 10 },
          { sku: "CHK-B", attributes: ATTRS, priceGross: "5.00", stockQuantity: 2 },
        ],
      },
    },
    include: { variants: true },
  })
  variantIds.a = product.variants.find((v) => v.sku === "CHK-A")!.id
  variantIds.b = product.variants.find((v) => v.sku === "CHK-B")!.id
})

beforeEach(async () => {
  session.userId = null
  requestLocale.value = "pl"
  cookieJar.guestToken = undefined
  cookieSet.mockClear()
  cookieDelete.mockClear()
  revalidatePath.mockClear()
  await prisma.order.deleteMany({
    where: { email: { in: [ORDER_EMAIL, CUSTOMER_EMAIL, ADMIN_EMAIL] } },
  })
  await prisma.cart.deleteMany({
    where: {
      OR: [{ guestToken: GUEST_TOKEN }, { userId: { in: [userIds.customer, userIds.admin] } }],
    },
  })
  await prisma.productVariant.update({ where: { id: variantIds.a }, data: { stockQuantity: 10 } })
  await prisma.productVariant.update({ where: { id: variantIds.b }, data: { stockQuantity: 2 } })
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

async function createCart(
  owner: { guestToken: string } | { userId: string },
  items: Array<{ variantId: string; quantity: number }>,
) {
  return prisma.cart.create({ data: { ...owner, items: { create: items } } })
}

async function ordersOf(email: string) {
  return prisma.order.findMany({ where: { email }, orderBy: { createdAt: "asc" } })
}

// Adres strony płatności, który zwraca mock Stripe (tests/mocks/handlers.ts).
const STRIPE_CHECKOUT_URL = "https://checkout.stripe.com/c/pay/cs_test_msw"

describe("placeOrderAction", () => {
  it("gość: składa zamówienie PENDING z kurierem za 0,00 i krajem Polska, czyści cookie koszyka, ustawia cookie zamówienia na 24 h, odświeża layout i zwraca URL Stripe Checkout; drugie zamówienie nadpisuje cookie", async () => {
    await createCart({ guestToken: GUEST_TOKEN }, [{ variantId: variantIds.a, quantity: 2 }])
    cookieJar.guestToken = GUEST_TOKEN

    const result = await placeOrderAction(VALID_INPUT)

    const [order] = await ordersOf(ORDER_EMAIL)
    expect(order).toBeDefined()
    expect(result).toEqual({ status: "success", data: STRIPE_CHECKOUT_URL })
    expect(order).toMatchObject({
      userId: null,
      status: "PENDING",
      shippingMethod: "COURIER",
      invoiceRequired: false,
      billingAddress: null,
      vatId: null,
      shippingAddress: { ...VALID_INPUT.shippingAddress, country: "Polska" },
    })
    expect(order!.shipping.toString()).toBe("0")
    expect(order!.total.toString()).toBe("39.98")
    expect(await prisma.cart.count({ where: { guestToken: GUEST_TOKEN } })).toBe(0)

    expect(cookieDelete).toHaveBeenCalledWith({ name: "__dg_guest_cart", path: "/" })
    expect(cookieSet).toHaveBeenCalledTimes(1)
    expect(cookieSet).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.any(String),
      expect.objectContaining({ httpOnly: true, maxAge: DAY_SECONDS }),
    )
    expect(orderNumberInCookie(cookieSet.mock.calls[0]![1] as string)).toBe(order!.orderNumber)
    const orderCookieName = cookieSet.mock.calls[0]![0] as string
    expect(revalidatePath).toHaveBeenCalledTimes(1)
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout")

    // Drugie zamówienie gościa: cookie z numerem nadpisane nowym, na nowe 24 h.
    await createCart({ guestToken: GUEST_TOKEN }, [{ variantId: variantIds.a, quantity: 1 }])
    cookieJar.guestToken = GUEST_TOKEN
    cookieSet.mockClear()

    const second = await placeOrderAction(VALID_INPUT)

    const orders = await ordersOf(ORDER_EMAIL)
    expect(orders).toHaveLength(2)
    const secondNumber = orders[1]!.orderNumber
    expect(secondNumber).not.toBe(order!.orderNumber)
    expect(second).toEqual({ status: "success", data: STRIPE_CHECKOUT_URL })
    expect(cookieSet).toHaveBeenCalledTimes(1)
    expect(cookieSet).toHaveBeenCalledWith(
      orderCookieName,
      expect.any(String),
      expect.objectContaining({ httpOnly: true, maxAge: DAY_SECONDS }),
    )
    expect(orderNumberInCookie(cookieSet.mock.calls[0]![1] as string)).toBe(secondNumber)
  })

  it("zalogowany klient i admin: zamówienie z koszyka użytkownika zapisane z jego userId, bez sprawdzania roli i bez cookie zamówienia", async () => {
    for (const [key, email] of [
      ["customer", CUSTOMER_EMAIL],
      ["admin", ADMIN_EMAIL],
    ] as const) {
      const userId = userIds[key]
      await createCart({ userId }, [{ variantId: variantIds.a, quantity: 1 }])
      session.userId = userId

      const result = await placeOrderAction({ ...VALID_INPUT, email })

      const [order] = await ordersOf(email)
      expect(order).toMatchObject({ userId, status: "PENDING" })
      expect(result).toEqual({ status: "success", data: STRIPE_CHECKOUT_URL })
      expect(await prisma.cart.count({ where: { userId } })).toBe(0)
    }
    expect(cookieSet).not.toHaveBeenCalled()
  })

  it("zapisuje w zamówieniu klienta i gościa język żądania; późniejsza zmiana języka nie zmienia złożonego zamówienia", async () => {
    // Klient w „en”: zamówienie ma „en”, a drugie, złożone po zmianie języka na „pl”, ma „pl”.
    session.userId = userIds.customer
    requestLocale.value = "en"
    await createCart({ userId: userIds.customer }, [{ variantId: variantIds.a, quantity: 1 }])
    await placeOrderAction({ ...VALID_INPUT, email: CUSTOMER_EMAIL })

    requestLocale.value = "pl"
    await createCart({ userId: userIds.customer }, [{ variantId: variantIds.a, quantity: 1 }])
    await placeOrderAction({ ...VALID_INPUT, email: CUSTOMER_EMAIL })

    const customerOrders = await ordersOf(CUSTOMER_EMAIL)
    expect(customerOrders.map((o) => o.locale)).toEqual(["en", "pl"])

    // Gość w „en”.
    session.userId = null
    requestLocale.value = "en"
    await createCart({ guestToken: GUEST_TOKEN }, [{ variantId: variantIds.a, quantity: 1 }])
    cookieJar.guestToken = GUEST_TOKEN
    await placeOrderAction(VALID_INPUT)

    const [guestOrder] = await ordersOf(ORDER_EMAIL)
    expect(guestOrder).toMatchObject({ userId: null, locale: "en" })
    // Kraj w bazie zostaje „Polska” także w „en”.
    expect(guestOrder!.shippingAddress).toMatchObject({ country: "Polska" })
  })

  it("kod pocztowy w złym formacie daje validation z fieldErrors po zagnieżdżonej ścieżce; brak zamówienia, koszyk bez zmian", async () => {
    const cart = await createCart({ guestToken: GUEST_TOKEN }, [
      { variantId: variantIds.a, quantity: 2 },
    ])
    cookieJar.guestToken = GUEST_TOKEN

    const result = await placeOrderAction({
      ...VALID_INPUT,
      shippingAddress: { ...VALID_INPUT.shippingAddress, postalCode: "0001" },
    })

    expect(result).toMatchObject({ status: "error", error: { type: "validation" } })
    if (result.status !== "error") return
    expect(result.error.fieldErrors?.map((e) => e.path)).toContainEqual([
      "shippingAddress",
      "postalCode",
    ])
    expect(await ordersOf(ORDER_EMAIL)).toHaveLength(0)
    const items = await prisma.cartItem.findMany({ where: { cartId: cart.id } })
    expect(items).toMatchObject([{ variantId: variantIds.a, quantity: 2 }])
    expect(cookieSet).not.toHaveBeenCalled()
    expect(cookieDelete).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("pusty koszyk daje CART_EMPTY, a pozycja ponad stan ORDER_ITEM_UNAVAILABLE z params; brak zamówienia i stan bez zmian", async () => {
    await createCart({ guestToken: GUEST_TOKEN }, [])
    cookieJar.guestToken = GUEST_TOKEN

    const empty = await placeOrderAction(VALID_INPUT)

    expect(empty).toMatchObject({
      status: "error",
      error: { type: "business", message: "errors.CART_EMPTY" },
    })

    await prisma.cart.deleteMany({ where: { guestToken: GUEST_TOKEN } })
    await createCart({ guestToken: GUEST_TOKEN }, [{ variantId: variantIds.b, quantity: 3 }])

    const unavailable = await placeOrderAction(VALID_INPUT)

    expect(unavailable).toMatchObject({
      status: "error",
      error: {
        type: "business",
        message: "errors.ORDER_ITEM_UNAVAILABLE",
        params: { productName: "Klawiatura checkout", available: 2, requested: 3 },
      },
    })
    expect(await ordersOf(ORDER_EMAIL)).toHaveLength(0)
    const variant = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variantIds.b },
    })
    expect(variant.stockQuantity).toBe(2)
    expect(cookieSet).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})
