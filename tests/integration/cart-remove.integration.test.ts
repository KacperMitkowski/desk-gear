import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy. Sesja (auth), cookies i revalidatePath
// są mockowane jak w cart-update: next/headers i next/server nie działają w node-owym Vitest.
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
    set: (name: string, value: string, options: unknown) => {
      cookieSet(name, value, options)
      if (name === "__dg_guest_cart") cookieJar.guestToken = value
    },
  })),
}))

const revalidatePath = vi.hoisted(() => vi.fn())
vi.mock("next/cache", () => ({ revalidatePath }))

import { removeFromCartAction } from "@/features/cart/actions/remove-from-cart.action"
import { prisma } from "@/lib/db/prisma"

const USER_EMAIL = "cart-remove@desk-gear.test"
const PRODUCT_SLUGS = ["cart-remove-active", "cart-remove-inactive"]
const GUEST_TOKEN = "cart-remove-guest-main"
const OTHER_GUEST_TOKEN = "cart-remove-guest-other"
const GUEST_TOKENS = [GUEST_TOKEN, OTHER_GUEST_TOKEN]

const FIXED_UPDATED_AT = new Date("2026-11-01T10:00:00.000Z")
const FIXED_EXPIRES_AT = new Date("2026-12-01T10:00:00.000Z")
const DAY_MS = 24 * 60 * 60 * 1000
const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60
const MISSING_ITEM_ID = "0198a000-0000-7000-8000-000000000000"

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
      name: "Cart remove aktywny",
      description: "Opis.",
      categoryId: category.id,
      isActive: true,
      variants: {
        create: [
          { sku: "CART-REM-A", attributes: ATTRS, priceGross: "249.9", stockQuantity: 10 },
          { sku: "CART-REM-B", attributes: ATTRS, priceGross: "99", stockQuantity: 10 },
          { sku: "CART-REM-OUT", attributes: ATTRS, priceGross: "10", stockQuantity: 0 },
        ],
      },
    },
    include: { variants: true },
  })
  const inactive = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUGS[1]!,
      name: "Cart remove nieaktywny",
      description: "Opis.",
      categoryId: category.id,
      isActive: false,
      variants: {
        create: [
          { sku: "CART-REM-INACTIVE", attributes: ATTRS, priceGross: "5", stockQuantity: 10 },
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

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

async function createCart(
  owner: { guestToken: string } | { userId: string },
  items: Array<[string, number]>,
) {
  return prisma.cart.create({
    data: {
      ...owner,
      updatedAt: FIXED_UPDATED_AT,
      expiresAt: FIXED_EXPIRES_AT,
      items: {
        create: items.map(([sku, quantity]) => ({ variantId: variantIds[sku]!, quantity })),
      },
    },
    include: { items: true },
  })
}

async function itemId(cartId: string, sku: string) {
  const item = await prisma.cartItem.findUniqueOrThrow({
    where: { cartId_variantId: { cartId, variantId: variantIds[sku]! } },
  })
  return item.id
}

async function skus(cartId: string) {
  const items = await prisma.cartItem.findMany({
    where: { cartId },
    include: { variant: { select: { sku: true } } },
    orderBy: { variant: { sku: "asc" } },
  })
  return items.map((i) => i.variant.sku)
}

describe("removeFromCartAction", () => {
  it("gość: usuwa wskazaną pozycję i zostawia pozostałe, przedłuża TTL, ustawia cookie na 30 dni i odświeża layout", async () => {
    const cart = await createCart({ guestToken: GUEST_TOKEN }, [
      ["CART-REM-A", 3],
      ["CART-REM-B", 1],
    ])
    cookieJar.guestToken = GUEST_TOKEN

    const result = await removeFromCartAction({ itemId: await itemId(cart.id, "CART-REM-A") })

    expect(result.status).toBe("success")
    expect(await skus(cart.id)).toEqual(["CART-REM-B"])
    expect(revalidatePath).toHaveBeenCalledTimes(1)
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout")
    expect(cookieSet).toHaveBeenCalledTimes(1)
    const [name, token, options] = cookieSet.mock.calls[0]!
    expect(name).toBe("__dg_guest_cart")
    expect(token).toBe(GUEST_TOKEN)
    expect(options).toEqual({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: false,
      maxAge: THIRTY_DAYS_SECONDS,
    })
    const refreshed = await prisma.cart.findUniqueOrThrow({ where: { id: cart.id } })
    expect(Math.abs(refreshed.expiresAt!.getTime() - (Date.now() + 30 * DAY_MS))).toBeLessThan(
      60_000,
    )
  })

  it("usuwa także pozycje niedostępne (stan 0, produkt nieaktywny)", async () => {
    const cart = await createCart({ guestToken: GUEST_TOKEN }, [
      ["CART-REM-A", 1],
      ["CART-REM-OUT", 2],
      ["CART-REM-INACTIVE", 2],
    ])
    cookieJar.guestToken = GUEST_TOKEN

    const outOfStock = await removeFromCartAction({
      itemId: await itemId(cart.id, "CART-REM-OUT"),
    })
    const inactive = await removeFromCartAction({
      itemId: await itemId(cart.id, "CART-REM-INACTIVE"),
    })

    expect(outOfStock.status).toBe("success")
    expect(inactive.status).toBe("success")
    expect(await skus(cart.id)).toEqual(["CART-REM-A"])
  })

  it("itemId niebędący UUID daje wynik validation bez zapisu, cookie i odświeżenia", async () => {
    const cart = await createCart({ guestToken: GUEST_TOKEN }, [["CART-REM-A", 3]])
    cookieJar.guestToken = GUEST_TOKEN

    const result = await removeFromCartAction({ itemId: "nie-uuid" })

    expect(result).toMatchObject({ status: "error", error: { type: "validation" } })
    expect(await skus(cart.id)).toEqual(["CART-REM-A"])
    expect(cookieSet).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("pozycja nieistniejąca, z cudzego koszyka i przy braku koszyka daje ten sam błąd; nic się nie zmienia", async () => {
    const other = await createCart({ guestToken: OTHER_GUEST_TOKEN }, [["CART-REM-B", 4]])
    const otherItemId = await itemId(other.id, "CART-REM-B")
    const own = await createCart({ guestToken: GUEST_TOKEN }, [["CART-REM-A", 3]])
    cookieJar.guestToken = GUEST_TOKEN

    const results = [
      await removeFromCartAction({ itemId: MISSING_ITEM_ID }),
      await removeFromCartAction({ itemId: otherItemId }),
    ]
    cookieJar.guestToken = undefined
    results.push(await removeFromCartAction({ itemId: otherItemId }))

    for (const result of results) {
      expect(result).toMatchObject({
        status: "error",
        error: { type: "business", message: "errors.CART_ITEM_NOT_FOUND" },
      })
    }
    expect(await skus(other.id)).toEqual(["CART-REM-B"])
    expect(await skus(own.id)).toEqual(["CART-REM-A"])
    const ownAfter = await prisma.cart.findUniqueOrThrow({ where: { id: own.id } })
    expect(ownAfter.expiresAt).toEqual(FIXED_EXPIRES_AT)
    expect(cookieSet).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("zalogowany usuwa ze swojego koszyka bez cookie, ignoruje cookie gościa i nie rusza jego koszyka", async () => {
    const userCart = await createCart({ userId }, [["CART-REM-A", 2]])
    const guestCart = await createCart({ guestToken: OTHER_GUEST_TOKEN }, [["CART-REM-B", 4]])
    session.userId = userId
    cookieJar.guestToken = OTHER_GUEST_TOKEN

    const own = await removeFromCartAction({ itemId: await itemId(userCart.id, "CART-REM-A") })
    const foreign = await removeFromCartAction({
      itemId: await itemId(guestCart.id, "CART-REM-B"),
    })

    expect(own.status).toBe("success")
    expect(await skus(userCart.id)).toEqual([])
    expect(foreign).toMatchObject({
      status: "error",
      error: { message: "errors.CART_ITEM_NOT_FOUND" },
    })
    expect(await skus(guestCart.id)).toEqual(["CART-REM-B"])
    const guestAfter = await prisma.cart.findUniqueOrThrow({ where: { id: guestCart.id } })
    expect(guestAfter.expiresAt).toEqual(FIXED_EXPIRES_AT)
    expect(cookieSet).not.toHaveBeenCalled()
    expect(revalidatePath).toHaveBeenCalledTimes(1)
  })
})
