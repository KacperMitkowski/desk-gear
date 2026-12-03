import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy. Sesja (auth), cookies i revalidatePath
// są mockowane jak w cart-add: next/headers i next/server nie działają w node-owym Vitest.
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

import { updateCartItemAction } from "@/features/cart/actions/update-cart-item.action"
import { prisma } from "@/lib/db/prisma"

const USER_EMAIL = "cart-update@desk-gear.test"
const PRODUCT_SLUGS = ["cart-update-active", "cart-update-inactive"]
const GUEST_TOKEN = "cart-update-guest-main"
const OTHER_GUEST_TOKEN = "cart-update-guest-other"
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
      name: "Cart update aktywny",
      description: "Opis.",
      categoryId: category.id,
      isActive: true,
      variants: {
        create: [
          { sku: "CART-UPD-A", attributes: ATTRS, priceGross: "249.9", stockQuantity: 10 },
          { sku: "CART-UPD-B", attributes: ATTRS, priceGross: "99", stockQuantity: 10 },
          { sku: "CART-UPD-OUT", attributes: ATTRS, priceGross: "10", stockQuantity: 0 },
        ],
      },
    },
    include: { variants: true },
  })
  const inactive = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUGS[1]!,
      name: "Cart update nieaktywny",
      description: "Opis.",
      categoryId: category.id,
      isActive: false,
      variants: {
        create: [
          { sku: "CART-UPD-INACTIVE", attributes: ATTRS, priceGross: "5", stockQuantity: 10 },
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

async function quantities(cartId: string) {
  const items = await prisma.cartItem.findMany({ where: { cartId }, orderBy: { id: "asc" } })
  return items.map((i) => i.quantity)
}

describe("updateCartItemAction", () => {
  it("gość: ustawia ilość wprost (także równą stanowi), przedłuża TTL, ustawia cookie na 30 dni i odświeża layout", async () => {
    const cart = await createCart({ guestToken: GUEST_TOKEN }, [["CART-UPD-A", 3]])
    const id = await itemId(cart.id, "CART-UPD-A")
    cookieJar.guestToken = GUEST_TOKEN

    const down = await updateCartItemAction({ itemId: id, quantity: 1 })

    expect(down.status).toBe("success")
    expect(await quantities(cart.id)).toEqual([1])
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

    const atStock = await updateCartItemAction({ itemId: id, quantity: 10 })

    expect(atStock.status).toBe("success")
    expect(await quantities(cart.id)).toEqual([10])
  })

  it("ilość ponad stan zwraca błąd ze stanem, a niedostępna pozycja błąd niedostępności; pozycje i TTL bez zmian", async () => {
    const cart = await createCart({ guestToken: GUEST_TOKEN }, [
      ["CART-UPD-A", 3],
      ["CART-UPD-OUT", 2],
      ["CART-UPD-INACTIVE", 2],
    ])
    cookieJar.guestToken = GUEST_TOKEN
    const before = await quantities(cart.id)

    const overStock = await updateCartItemAction({
      itemId: await itemId(cart.id, "CART-UPD-A"),
      quantity: 11,
    })
    const outOfStock = await updateCartItemAction({
      itemId: await itemId(cart.id, "CART-UPD-OUT"),
      quantity: 1,
    })
    const inactive = await updateCartItemAction({
      itemId: await itemId(cart.id, "CART-UPD-INACTIVE"),
      quantity: 1,
    })

    expect(overStock).toMatchObject({
      status: "error",
      error: {
        type: "business",
        message: "errors.CART_QUANTITY_EXCEEDS_STOCK",
        params: { available: 10 },
      },
    })
    for (const result of [outOfStock, inactive]) {
      expect(result).toMatchObject({
        status: "error",
        error: { type: "business", message: "errors.PRODUCT_UNAVAILABLE" },
      })
    }
    expect(await quantities(cart.id)).toEqual(before)
    const after = await prisma.cart.findUniqueOrThrow({ where: { id: cart.id } })
    expect(after.updatedAt).toEqual(FIXED_UPDATED_AT)
    expect(after.expiresAt).toEqual(FIXED_EXPIRES_AT)
    expect(cookieSet).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it.each([
    ["itemId niebędący UUID", { itemId: "nie-uuid", quantity: 1 }],
    ["ilość 0", { itemId: MISSING_ITEM_ID, quantity: 0 }],
    ["ilość -1", { itemId: MISSING_ITEM_ID, quantity: -1 }],
    ["ilość 1.5", { itemId: MISSING_ITEM_ID, quantity: 1.5 }],
  ])("%s daje wynik validation bez zapisu, cookie i odświeżenia", async (_label, input) => {
    const cart = await createCart({ guestToken: GUEST_TOKEN }, [["CART-UPD-A", 3]])
    cookieJar.guestToken = GUEST_TOKEN

    const result = await updateCartItemAction(input)

    expect(result).toMatchObject({ status: "error", error: { type: "validation" } })
    expect(await quantities(cart.id)).toEqual([3])
    expect(cookieSet).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("pozycja nieistniejąca, z cudzego koszyka i przy braku koszyka daje ten sam błąd; nic się nie zmienia", async () => {
    const other = await createCart({ guestToken: OTHER_GUEST_TOKEN }, [["CART-UPD-B", 4]])
    const otherItemId = await itemId(other.id, "CART-UPD-B")
    const own = await createCart({ guestToken: GUEST_TOKEN }, [["CART-UPD-A", 3]])
    cookieJar.guestToken = GUEST_TOKEN

    const results = [
      await updateCartItemAction({ itemId: MISSING_ITEM_ID, quantity: 1 }),
      await updateCartItemAction({ itemId: otherItemId, quantity: 1 }),
    ]
    cookieJar.guestToken = undefined
    results.push(await updateCartItemAction({ itemId: otherItemId, quantity: 1 }))

    for (const result of results) {
      expect(result).toMatchObject({
        status: "error",
        error: { type: "business", message: "errors.CART_ITEM_NOT_FOUND" },
      })
    }
    expect(await quantities(other.id)).toEqual([4])
    expect(await quantities(own.id)).toEqual([3])
    const ownAfter = await prisma.cart.findUniqueOrThrow({ where: { id: own.id } })
    expect(ownAfter.expiresAt).toEqual(FIXED_EXPIRES_AT)
    expect(cookieSet).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("zalogowany zmienia pozycję swojego koszyka bez cookie, ignoruje cookie gościa i nie zmienia pozycji z jego koszyka", async () => {
    const userCart = await createCart({ userId }, [["CART-UPD-A", 2]])
    const guestCart = await createCart({ guestToken: OTHER_GUEST_TOKEN }, [["CART-UPD-B", 4]])
    session.userId = userId
    cookieJar.guestToken = OTHER_GUEST_TOKEN

    const own = await updateCartItemAction({
      itemId: await itemId(userCart.id, "CART-UPD-A"),
      quantity: 6,
    })
    const foreign = await updateCartItemAction({
      itemId: await itemId(guestCart.id, "CART-UPD-B"),
      quantity: 1,
    })

    expect(own.status).toBe("success")
    expect(await quantities(userCart.id)).toEqual([6])
    expect(foreign).toMatchObject({
      status: "error",
      error: { message: "errors.CART_ITEM_NOT_FOUND" },
    })
    expect(await quantities(guestCart.id)).toEqual([4])
    const guestAfter = await prisma.cart.findUniqueOrThrow({ where: { id: guestCart.id } })
    expect(guestAfter.expiresAt).toEqual(FIXED_EXPIRES_AT)
    expect(cookieSet).not.toHaveBeenCalled()
    expect(revalidatePath).toHaveBeenCalledTimes(1)
  })
})
