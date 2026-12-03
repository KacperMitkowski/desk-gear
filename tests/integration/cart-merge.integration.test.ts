import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy. Logowanie Auth.js (signIn), pakiet
// next-auth i cookies są mockowane jak w auth-login i cart-remove: next/headers i next/server
// nie działają w node-owym Vitest. Słoik cookie pamięta set i delete, żeby sprawdzić skasowanie.
vi.mock("@/lib/auth/auth", () => ({ auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() }))

vi.mock("next-auth", () => {
  class AuthError extends Error {
    constructor(message?: string) {
      super(message)
      this.name = "AuthError"
    }
  }
  return { AuthError }
})

const cookieJar = vi.hoisted(() => ({ guestToken: undefined as string | undefined }))
const cookieWrite = vi.hoisted(() => vi.fn())
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === "__dg_guest_cart" && cookieJar.guestToken !== undefined
        ? { name, value: cookieJar.guestToken }
        : undefined,
    set: (name: string, value: string, options: unknown) => {
      cookieWrite("set", name, value, options)
      if (name === "__dg_guest_cart") cookieJar.guestToken = value
    },
    delete: (arg: string | { name: string }) => {
      const name = typeof arg === "string" ? arg : arg.name
      cookieWrite("delete", arg)
      if (name === "__dg_guest_cart") cookieJar.guestToken = undefined
    },
  })),
}))

import { AuthError } from "next-auth"

import { loginAction } from "@/features/auth/actions"
import { getCart } from "@/features/cart/services/cart.service"
import { signIn } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"

const mockSignIn = vi.mocked(signIn)

const USER_EMAIL = "cart-merge@desk-gear.test"
const PASSWORD = "ChangeMe1234!"
const PRODUCT_SLUGS = ["cart-merge-active", "cart-merge-inactive"]
const GUEST_TOKEN = "cart-merge-guest-main"
const OTHER_GUEST_TOKEN = "cart-merge-guest-other"
const GUEST_TOKENS = [GUEST_TOKEN, OTHER_GUEST_TOKEN]

const FUTURE_EXPIRES_AT = new Date("2099-01-01T00:00:00.000Z")
const PAST_EXPIRES_AT = new Date("2020-01-01T00:00:00.000Z")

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
      name: "Cart merge aktywny",
      description: "Opis.",
      categoryId: category.id,
      isActive: true,
      variants: {
        create: [
          { sku: "CART-MRG-A", attributes: ATTRS, priceGross: "100", stockQuantity: 10 },
          { sku: "CART-MRG-LOW", attributes: ATTRS, priceGross: "50", stockQuantity: 3 },
          { sku: "CART-MRG-OUT", attributes: ATTRS, priceGross: "10", stockQuantity: 0 },
        ],
      },
    },
    include: { variants: true },
  })
  const inactive = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUGS[1]!,
      name: "Cart merge nieaktywny",
      description: "Opis.",
      categoryId: category.id,
      isActive: false,
      variants: {
        create: [
          { sku: "CART-MRG-INACTIVE", attributes: ATTRS, priceGross: "5", stockQuantity: 2 },
        ],
      },
    },
    include: { variants: true },
  })
  for (const v of [...active.variants, ...inactive.variants]) variantIds[v.sku] = v.id
})

beforeEach(async () => {
  cookieJar.guestToken = undefined
  cookieWrite.mockClear()
  mockSignIn.mockReset()
  mockSignIn.mockResolvedValue(undefined as never)
  await prisma.cart.deleteMany({
    where: { OR: [{ userId }, { guestToken: { in: GUEST_TOKENS } }] },
  })
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

async function createGuestCart(
  guestToken: string,
  items: Array<[string, number]>,
  expiresAt = FUTURE_EXPIRES_AT,
) {
  return prisma.cart.create({
    data: {
      guestToken,
      expiresAt,
      items: {
        create: items.map(([sku, quantity]) => ({ variantId: variantIds[sku]!, quantity })),
      },
    },
  })
}

async function quantities(cartId: string) {
  const items = await prisma.cartItem.findMany({
    where: { cartId },
    include: { variant: { select: { sku: true } } },
  })
  return Object.fromEntries(items.map((i) => [i.variant.sku, i.quantity]))
}

describe("loginAction - przejęcie koszyka gościa przez użytkownika bez koszyka", () => {
  it("koszyk gościa staje się koszykiem użytkownika z tymi samymi pozycjami, bez tokenu i wygaśnięcia", async () => {
    const guestCart = await createGuestCart(GUEST_TOKEN, [
      ["CART-MRG-A", 2],
      ["CART-MRG-LOW", 5],
      ["CART-MRG-OUT", 1],
      ["CART-MRG-INACTIVE", 4],
    ])
    cookieJar.guestToken = GUEST_TOKEN

    const result = await loginAction({ email: USER_EMAIL, password: PASSWORD }, "/products")

    expect(result).toEqual({ status: "success", data: { redirectTo: "/products" } })
    const cart = await prisma.cart.findUniqueOrThrow({ where: { id: guestCart.id } })
    expect(cart.userId).toBe(userId)
    expect(cart.guestToken).toBeNull()
    expect(cart.expiresAt).toBeNull()
    // Dostępna ponad stan przycięta do stanu (5 -> 3); niedostępne (stan 0, produkt nieaktywny
    // z ilością ponad stan) zostają z ilością gościa.
    expect(await quantities(guestCart.id)).toEqual({
      "CART-MRG-A": 2,
      "CART-MRG-LOW": 3,
      "CART-MRG-OUT": 1,
      "CART-MRG-INACTIVE": 4,
    })
    expect(cookieJar.guestToken).toBeUndefined()
    expect(cookieWrite).toHaveBeenCalledWith("delete", { name: "__dg_guest_cart", path: "/" })

    // Odczyt koszyka zalogowanego widzi scalone pozycje; badge liczy tylko dostępne (2 + 3).
    const userCart = await getCart({ kind: "user", userId })
    expect(userCart.id).toBe(guestCart.id)
    expect(userCart.items).toHaveLength(4)
    expect(userCart.itemCount).toBe(5)
  })

  it("wygasły koszyk gościa i e-mail w innej wielkości liter: koszyk trafia do tego konta", async () => {
    const guestCart = await createGuestCart(GUEST_TOKEN, [["CART-MRG-A", 1]], PAST_EXPIRES_AT)
    cookieJar.guestToken = GUEST_TOKEN

    const result = await loginAction({ email: "Cart-Merge@Desk-Gear.TEST", password: PASSWORD })

    expect(result).toEqual({ status: "success", data: { redirectTo: "/" } })
    const cart = await prisma.cart.findUniqueOrThrow({ where: { id: guestCart.id } })
    expect(cart.userId).toBe(userId)
    expect(cart.guestToken).toBeNull()
    expect(cart.expiresAt).toBeNull()
    expect(await quantities(guestCart.id)).toEqual({ "CART-MRG-A": 1 })
    expect(cookieJar.guestToken).toBeUndefined()
  })

  it("bez cookie gościa logowanie nie zmienia żadnego koszyka ani cookie", async () => {
    const otherGuestCart = await createGuestCart(OTHER_GUEST_TOKEN, [["CART-MRG-A", 2]])

    const result = await loginAction({ email: USER_EMAIL, password: PASSWORD }, "/products")

    expect(result).toEqual({ status: "success", data: { redirectTo: "/products" } })
    const after = await prisma.cart.findUniqueOrThrow({ where: { id: otherGuestCart.id } })
    expect(after).toEqual(otherGuestCart)
    expect(await quantities(otherGuestCart.id)).toEqual({ "CART-MRG-A": 2 })
    expect(await prisma.cart.findUnique({ where: { userId } })).toBeNull()
    expect(cookieWrite).not.toHaveBeenCalled()
  })

  it.each([
    {
      name: "błędne dane logowania",
      email: USER_EMAIL,
      arrange: () => mockSignIn.mockRejectedValue(new AuthError("CredentialsSignin")),
      error: { type: "auth", message: "errors.INVALID_CREDENTIALS" },
    },
    {
      name: "błąd walidacji formularza",
      email: "niepoprawny",
      arrange: () => {},
      error: { type: "validation" },
    },
  ])(
    "$name: wynik jak dziś, koszyk gościa i cookie bez zmian",
    async ({ email, arrange, error }) => {
      const guestCart = await createGuestCart(GUEST_TOKEN, [["CART-MRG-A", 2]])
      cookieJar.guestToken = GUEST_TOKEN
      arrange()

      const result = await loginAction({ email, password: PASSWORD })

      expect(result).toMatchObject({ status: "error", error })
      const after = await prisma.cart.findUniqueOrThrow({ where: { id: guestCart.id } })
      expect(after).toEqual(guestCart)
      expect(await quantities(guestCart.id)).toEqual({ "CART-MRG-A": 2 })
      expect(await prisma.cart.findUnique({ where: { userId } })).toBeNull()
      expect(cookieJar.guestToken).toBe(GUEST_TOKEN)
      expect(cookieWrite).not.toHaveBeenCalled()
    },
  )
})
