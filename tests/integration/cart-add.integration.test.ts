import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL) — odczyt koszyka po userId i po cookie gościa, bez mockowania Prismy.
// Sesja (auth) i cookies z next/headers są mockowane: oba ciągną next/server, którego node-owy Vitest nie rozwiązuje.
const session = vi.hoisted(() => ({ userId: null as string | null }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => (session.userId ? { user: { id: session.userId } } : null)),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

const cookieJar = vi.hoisted(() => ({ guestToken: undefined as string | undefined }))
const cookieSet = vi.hoisted(() => vi.fn())
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === "__dg_guest_cart" && cookieJar.guestToken !== undefined
        ? { name, value: cookieJar.guestToken }
        : undefined,
    // Jak przeglądarka: zapisane cookie wraca w kolejnym żądaniu.
    set: (name: string, value: string, options: unknown) => {
      cookieSet(name, value, options)
      if (name === "__dg_guest_cart") cookieJar.guestToken = value
    },
  })),
}))

const revalidatePath = vi.hoisted(() => vi.fn())
vi.mock("next/cache", () => ({ revalidatePath }))

import { addToCartAction } from "@/features/cart/actions/add-to-cart.action"
import { getCartContext } from "@/features/cart/context"
import { getCart } from "@/features/cart/services/cart.service"
import { prisma } from "@/lib/db/prisma"

const USER_EMAIL = "cart-add@desk-gear.test"
const PRODUCT_SLUGS = ["cart-add-active", "cart-add-inactive"]
const GUEST_TOKEN = "cart-add-guest-main"
const OTHER_GUEST_TOKEN = "cart-add-guest-other"
const EMPTY_GUEST_TOKEN = "cart-add-guest-empty"
const MISSING_GUEST_TOKEN = "cart-add-guest-missing"
const GUEST_TOKENS = [GUEST_TOKEN, OTHER_GUEST_TOKEN, EMPTY_GUEST_TOKEN, MISSING_GUEST_TOKEN]

const FIXED_UPDATED_AT = new Date("2026-11-01T10:00:00.000Z")
const FIXED_EXPIRES_AT = new Date("2026-12-01T10:00:00.000Z")

let userId: string
const variantIds: Record<string, string> = {}

async function purgeTestData() {
  await prisma.cart.deleteMany({ where: { guestToken: { in: GUEST_TOKENS } } })
  await prisma.user.deleteMany({ where: { email: USER_EMAIL } })
  await prisma.product.deleteMany({ where: { slug: { in: PRODUCT_SLUGS } } })
}

const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }

beforeAll(async () => {
  await purgeTestData()
  const category = await prisma.category.findFirstOrThrow()
  const user = await prisma.user.create({
    data: { email: USER_EMAIL, passwordHash: "test-not-a-real-hash" },
  })
  userId = user.id

  const active = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUGS[0]!,
      name: "Cart add aktywny",
      description: "Opis.",
      categoryId: category.id,
      isActive: true,
      variants: {
        create: [
          { sku: "CART-ADD-A", attributes: ATTRS, priceGross: "249.9", stockQuantity: 10 },
          { sku: "CART-ADD-B", attributes: ATTRS, priceGross: "99", stockQuantity: 10 },
          { sku: "CART-ADD-OUT", attributes: ATTRS, priceGross: "10", stockQuantity: 0 },
        ],
      },
    },
    include: { variants: true },
  })
  const inactive = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUGS[1]!,
      name: "Cart add nieaktywny",
      description: "Opis.",
      categoryId: category.id,
      isActive: false,
      variants: {
        create: [
          { sku: "CART-ADD-INACTIVE", attributes: ATTRS, priceGross: "5", stockQuantity: 10 },
        ],
      },
    },
    include: { variants: true },
  })
  for (const v of [...active.variants, ...inactive.variants]) variantIds[v.sku] = v.id
})

beforeEach(async () => {
  session.userId = null
  cookieJar.guestToken = undefined
  cookieSet.mockClear()
  revalidatePath.mockClear()
  await prisma.cart.deleteMany({
    where: { OR: [{ userId }, { guestToken: { in: GUEST_TOKENS } }] },
  })
})

// Tokeny wystawione przez akcję (losowe UUID) nie są na liście GUEST_TOKENS: sprzątamy je po cookie.
afterEach(async () => {
  const issued = cookieSet.mock.calls.map((call) => call[1] as string)
  await prisma.cart.deleteMany({ where: { guestToken: { in: issued } } })
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

async function createGuestCart(token: string, items: Array<[string, number]>) {
  return prisma.cart.create({
    data: {
      guestToken: token,
      updatedAt: FIXED_UPDATED_AT,
      expiresAt: FIXED_EXPIRES_AT,
      items: {
        create: items.map(([sku, quantity]) => ({ variantId: variantIds[sku]!, quantity })),
      },
    },
  })
}

describe("getCart", () => {
  it("koszyk gościa z cookie: itemCount to suma sztuk, ceny jako Money, a odczyt niczego nie zapisuje", async () => {
    const cart = await createGuestCart(GUEST_TOKEN, [
      ["CART-ADD-A", 2],
      ["CART-ADD-B", 1],
    ])
    cookieJar.guestToken = GUEST_TOKEN

    const result = await getCart(await getCartContext())

    expect(result.id).toBe(cart.id)
    expect(result.itemCount).toBe(3)
    expect(result.items.map((i) => [i.sku, i.quantity, i.unitPrice]).sort()).toEqual([
      ["CART-ADD-A", 2, "249.90"],
      ["CART-ADD-B", 1, "99.00"],
    ])
    const after = await prisma.cart.findUniqueOrThrow({
      where: { id: cart.id },
      include: { items: true },
    })
    expect(after.updatedAt).toEqual(FIXED_UPDATED_AT)
    expect(after.expiresAt).toEqual(FIXED_EXPIRES_AT)
    expect(after.items.map((i) => i.quantity).sort()).toEqual([1, 2])
  })

  it("pozycje ze stanem 0 i z produktu nieaktywnego nie wliczają się do itemCount", async () => {
    await createGuestCart(GUEST_TOKEN, [
      ["CART-ADD-A", 2],
      ["CART-ADD-OUT", 4],
      ["CART-ADD-INACTIVE", 5],
    ])
    cookieJar.guestToken = GUEST_TOKEN

    const result = await getCart(await getCartContext())

    expect(result.itemCount).toBe(2)
    expect(
      result.items
        .filter((i) => !i.available)
        .map((i) => i.sku)
        .sort(),
    ).toEqual(["CART-ADD-INACTIVE", "CART-ADD-OUT"])
  })

  it("cookie wskazujące nieistniejący koszyk albo brak cookie dają pusty koszyk i nie tworzą wiersza Cart", async () => {
    const before = await prisma.cart.count()

    cookieJar.guestToken = MISSING_GUEST_TOKEN
    const withStaleCookie = await getCart(await getCartContext())
    cookieJar.guestToken = undefined
    const withoutCookie = await getCart(await getCartContext())

    expect(withStaleCookie).toEqual({ id: null, items: [], itemCount: 0, total: "0.00" })
    expect(withoutCookie).toEqual({ id: null, items: [], itemCount: 0, total: "0.00" })
    expect(await prisma.cart.count()).toBe(before)
    expect(await prisma.cart.findUnique({ where: { guestToken: MISSING_GUEST_TOKEN } })).toBeNull()
  })

  it("zalogowany dostaje koszyk po userId i ignoruje cookie gościa wskazujące inny koszyk", async () => {
    const userCart = await prisma.cart.create({
      data: { userId, items: { create: [{ variantId: variantIds["CART-ADD-B"]!, quantity: 4 }] } },
    })
    await createGuestCart(OTHER_GUEST_TOKEN, [["CART-ADD-A", 7]])
    session.userId = userId
    cookieJar.guestToken = OTHER_GUEST_TOKEN

    const result = await getCart(await getCartContext())

    expect(result.id).toBe(userCart.id)
    expect(result.itemCount).toBe(4)
    expect(result.items.map((i) => i.sku)).toEqual(["CART-ADD-B"])
  })

  it("zalogowany bez własnego koszyka dostaje pusty koszyk, nawet gdy cookie gościa wskazuje pełny", async () => {
    await createGuestCart(OTHER_GUEST_TOKEN, [["CART-ADD-A", 7]])
    session.userId = userId
    cookieJar.guestToken = OTHER_GUEST_TOKEN

    const result = await getCart(await getCartContext())

    expect(result).toEqual({ id: null, items: [], itemCount: 0, total: "0.00" })
    expect(await prisma.cart.findUnique({ where: { userId } })).toBeNull()
  })
})

const DAY_MS = 24 * 60 * 60 * 1000
const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const MISSING_VARIANT_ID = "0198a000-0000-7000-8000-000000000000"

async function cartItems(cartId: string) {
  const items = await prisma.cartItem.findMany({ where: { cartId } })
  return items.map((i) => [i.variantId, i.quantity] as const)
}

describe("addToCartAction", () => {
  it("gość bez cookie: tworzy koszyk i cookie leniwie, kolejne dodanie zwiększa tę samą pozycję i przedłuża TTL", async () => {
    const cartsBefore = await prisma.cart.count()
    const variantId = variantIds["CART-ADD-A"]!

    const first = await addToCartAction({ variantId, quantity: 2 })

    expect(first.status).toBe("success")
    expect(cookieSet).toHaveBeenCalledTimes(1)
    const [name, token, options] = cookieSet.mock.calls[0]!
    expect(name).toBe("__dg_guest_cart")
    expect(token).toMatch(UUID_RE)
    expect(options).toEqual({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: false,
      maxAge: THIRTY_DAYS_SECONDS,
    })
    expect(await prisma.cart.count()).toBe(cartsBefore + 1)
    const cart = await prisma.cart.findUniqueOrThrow({ where: { guestToken: token } })
    expect((await getCart(await getCartContext())).itemCount).toBe(2)
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout")

    // Kolejna mutacja przy bliskim wygaśnięciu: wygaśnięcie wraca do 30 dni od teraz (R4).
    await prisma.cart.update({
      where: { id: cart.id },
      data: { expiresAt: new Date(Date.now() + DAY_MS) },
    })
    cookieSet.mockClear()
    const second = await addToCartAction({ variantId, quantity: 3 })

    expect(second.status).toBe("success")
    expect(await cartItems(cart.id)).toEqual([[variantId, 5]])
    expect(cookieSet).toHaveBeenCalledTimes(1)
    expect(cookieSet.mock.calls[0]![1]).toBe(token)
    expect(cookieSet.mock.calls[0]![2]).toMatchObject({ maxAge: THIRTY_DAYS_SECONDS })
    const refreshed = await prisma.cart.findUniqueOrThrow({ where: { id: cart.id } })
    expect(Math.abs(refreshed.expiresAt!.getTime() - (Date.now() + 30 * DAY_MS))).toBeLessThan(
      60_000,
    )
  })

  it("flaga secure cookie tylko na produkcji, a cookie wskazujące nieistniejący koszyk daje nowy koszyk gościa", async () => {
    vi.stubEnv("NODE_ENV", "production")
    cookieJar.guestToken = MISSING_GUEST_TOKEN

    let result
    try {
      result = await addToCartAction({ variantId: variantIds["CART-ADD-A"]!, quantity: 1 })
    } finally {
      vi.unstubAllEnvs()
    }

    expect(result.status).toBe("success")
    const [, token, options] = cookieSet.mock.calls[0]!
    expect(options).toMatchObject({ secure: true })
    expect(token).toMatch(UUID_RE)
    expect(token).not.toBe(MISSING_GUEST_TOKEN)
    expect(await prisma.cart.findUnique({ where: { guestToken: MISSING_GUEST_TOKEN } })).toBeNull()
    const cart = await prisma.cart.findUniqueOrThrow({ where: { guestToken: token } })
    expect(await cartItems(cart.id)).toEqual([[variantIds["CART-ADD-A"], 1]])
  })

  it("zalogowany bez koszyka dostaje koszyk po userId i nie dotyka cookie ani koszyka gościa", async () => {
    const guestCart = await createGuestCart(OTHER_GUEST_TOKEN, [["CART-ADD-B", 1]])
    session.userId = userId
    cookieJar.guestToken = OTHER_GUEST_TOKEN

    const result = await addToCartAction({ variantId: variantIds["CART-ADD-A"]!, quantity: 2 })

    expect(result.status).toBe("success")
    const userCart = await prisma.cart.findUniqueOrThrow({ where: { userId } })
    expect(await cartItems(userCart.id)).toEqual([[variantIds["CART-ADD-A"], 2]])
    expect(cookieSet).not.toHaveBeenCalled()
    const guestAfter = await prisma.cart.findUniqueOrThrow({
      where: { id: guestCart.id },
      include: { items: true },
    })
    expect(guestAfter.updatedAt).toEqual(FIXED_UPDATED_AT)
    expect(guestAfter.expiresAt).toEqual(FIXED_EXPIRES_AT)
    expect(guestAfter.items.map((i) => i.quantity)).toEqual([1])
  })

  it("dwa równoległe pierwsze dodania zalogowanego bez koszyka trafiają do jednego koszyka", async () => {
    session.userId = userId

    const results = await Promise.all([
      addToCartAction({ variantId: variantIds["CART-ADD-A"]!, quantity: 2 }),
      addToCartAction({ variantId: variantIds["CART-ADD-A"]!, quantity: 3 }),
    ])

    expect(results.map((r) => r.status)).toEqual(["success", "success"])
    const userCart = await prisma.cart.findUniqueOrThrow({ where: { userId } })
    expect(await cartItems(userCart.id)).toEqual([[variantIds["CART-ADD-A"], 5]])
  })

  it("przekroczenie stanu odrzuca całość błędem INSUFFICIENT_STOCK z X = stan i Y = ilość w koszyku", async () => {
    const cart = await createGuestCart(GUEST_TOKEN, [["CART-ADD-A", 8]])
    cookieJar.guestToken = GUEST_TOKEN

    const result = await addToCartAction({ variantId: variantIds["CART-ADD-A"]!, quantity: 3 })

    expect(result).toMatchObject({
      status: "error",
      error: {
        type: "business",
        message: "errors.INSUFFICIENT_STOCK",
        params: { available: 10, requested: 8 },
      },
    })
    expect(await cartItems(cart.id)).toEqual([[variantIds["CART-ADD-A"], 8]])
    expect(cookieSet).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("wariant ze stanem 0 nie zostaje dodany i nie powstaje koszyk", async () => {
    const cartsBefore = await prisma.cart.count()

    const result = await addToCartAction({ variantId: variantIds["CART-ADD-OUT"]!, quantity: 1 })

    expect(result).toMatchObject({
      status: "error",
      error: {
        type: "business",
        message: "errors.INSUFFICIENT_STOCK",
        params: { available: 0, requested: 0 },
      },
    })
    expect(await prisma.cart.count()).toBe(cartsBefore)
    expect(cookieSet).not.toHaveBeenCalled()
  })

  it("nieistniejący wariant i wariant produktu nieaktywnego dają ten sam błąd niedostępnego produktu", async () => {
    const cart = await createGuestCart(GUEST_TOKEN, [["CART-ADD-B", 1]])
    cookieJar.guestToken = GUEST_TOKEN

    const results = [
      await addToCartAction({ variantId: MISSING_VARIANT_ID, quantity: 1 }),
      await addToCartAction({ variantId: variantIds["CART-ADD-INACTIVE"]!, quantity: 1 }),
    ]

    for (const result of results) {
      expect(result).toMatchObject({
        status: "error",
        error: { type: "business", message: "errors.PRODUCT_UNAVAILABLE" },
      })
    }
    expect(await cartItems(cart.id)).toEqual([[variantIds["CART-ADD-B"], 1]])
    expect(cookieSet).not.toHaveBeenCalled()
  })

  it.each([
    ["variantId niebędący UUID", { variantId: "nie-uuid", quantity: 1 }],
    ["ilość 0", { variantId: MISSING_VARIANT_ID, quantity: 0 }],
    ["ilość -1", { variantId: MISSING_VARIANT_ID, quantity: -1 }],
    ["ilość 1.5", { variantId: MISSING_VARIANT_ID, quantity: 1.5 }],
  ])("%s daje wynik validation bez zapisu", async (_label, input) => {
    const cartsBefore = await prisma.cart.count()

    const result = await addToCartAction(input)

    expect(result).toMatchObject({ status: "error", error: { type: "validation" } })
    expect(await prisma.cart.count()).toBe(cartsBefore)
    expect(cookieSet).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})
