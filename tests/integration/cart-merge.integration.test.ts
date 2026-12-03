import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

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

// Wstrzyknięcie błędu w trakcie scalania (R7): przy włączonej fladze zapis pozycji do koszyka użytkownika
// rzuca po pierwszym udanym zapisie. Bez flagi repozytorium działa na realnej bazie bez zmian.
const mergeFault = vi.hoisted(() => ({ enabled: false, writes: 0 }))
vi.mock("@/features/cart/repositories/cart.repository", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/cart/repositories/cart.repository")>()
  return {
    ...actual,
    setItemQuantity: async (...args: Parameters<typeof actual.setItemQuantity>) => {
      if (mergeFault.enabled && mergeFault.writes >= 1) throw new Error("merge fault")
      await actual.setItemQuantity(...args)
      mergeFault.writes += 1
    },
  }
})

import { AuthError } from "next-auth"

import { loginAction } from "@/features/auth/actions"
import { getCart, mergeGuestIntoUser } from "@/features/cart/services/cart.service"
import { signIn } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"

const mockSignIn = vi.mocked(signIn)

const USER_EMAIL = "cart-merge@desk-gear.test"
const OTHER_USER_EMAIL = "cart-merge-other@desk-gear.test"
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
  await prisma.user.deleteMany({ where: { email: { in: [USER_EMAIL, OTHER_USER_EMAIL] } } })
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
  mergeFault.enabled = false
  mergeFault.writes = 0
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

// Czeka (maks. ok. 4 s), aż jakieś połączenie z bazą czeka na blokadę trzymaną przez proces `pid`.
async function waitUntilBlockedBy(pid: number) {
  for (let attempt = 0; attempt < 80; attempt++) {
    const [{ waiting }] = await prisma.$queryRaw<[{ waiting: number }]>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity WHERE ${pid}::int = ANY(pg_blocking_pids(pid))`
    if (waiting > 0) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error(`Żadne połączenie nie czeka na blokadę procesu ${pid}`)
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

async function createUserCart(items: Array<[string, number]>) {
  return prisma.cart.create({
    data: {
      userId,
      items: {
        create: items.map(([sku, quantity]) => ({ variantId: variantIds[sku]!, quantity })),
      },
    },
  })
}

describe("loginAction - scalenie koszyka gościa z istniejącym koszykiem użytkownika", () => {
  it("pozycje obu koszyków trafiają do koszyka użytkownika wg reguły sumy, a koszyk gościa znika", async () => {
    const userCart = await createUserCart([
      ["CART-MRG-A", 4],
      ["CART-MRG-OUT", 1],
    ])
    const guestCart = await createGuestCart(GUEST_TOKEN, [
      ["CART-MRG-A", 8],
      ["CART-MRG-LOW", 5],
      ["CART-MRG-OUT", 2],
      ["CART-MRG-INACTIVE", 4],
    ])
    cookieJar.guestToken = GUEST_TOKEN

    const result = await loginAction({ email: USER_EMAIL, password: PASSWORD }, "/products")

    expect(result).toEqual({ status: "success", data: { redirectTo: "/products" } })
    // Ten sam wariant: 4 + 8 = 12, przycięte do stanu 10. Tylko u gościa: 5, przycięte do stanu 3.
    // Niedostępne bez przycinania: stan 0 sumowany 1 + 2 = 3, produkt nieaktywny (stan 2) wstawiony z 4.
    expect(await quantities(userCart.id)).toEqual({
      "CART-MRG-A": 10,
      "CART-MRG-LOW": 3,
      "CART-MRG-OUT": 3,
      "CART-MRG-INACTIVE": 4,
    })
    expect(await prisma.cart.findUnique({ where: { id: guestCart.id } })).toBeNull()
    expect(await prisma.cartItem.count({ where: { cartId: guestCart.id } })).toBe(0)

    const cart = await getCart({ kind: "user", userId })
    expect(cart.id).toBe(userCart.id)
    expect(Object.fromEntries(cart.items.map((i) => [i.sku, i.available]))).toEqual({
      "CART-MRG-A": true,
      "CART-MRG-LOW": true,
      "CART-MRG-OUT": false,
      "CART-MRG-INACTIVE": false,
    })
  })

  it("błąd po zapisie pierwszej pozycji zostawia oba koszyki bez zmian", async () => {
    const userCart = await createUserCart([["CART-MRG-A", 4]])
    const guestCart = await createGuestCart(GUEST_TOKEN, [
      ["CART-MRG-A", 3],
      ["CART-MRG-LOW", 2],
    ])
    cookieJar.guestToken = GUEST_TOKEN
    mergeFault.enabled = true

    await loginAction({ email: USER_EMAIL, password: PASSWORD })

    expect(mergeFault.writes).toBe(1)
    expect(await prisma.cart.findUniqueOrThrow({ where: { id: userCart.id } })).toEqual(userCart)
    expect(await quantities(userCart.id)).toEqual({ "CART-MRG-A": 4 })
    expect(await prisma.cart.findUniqueOrThrow({ where: { id: guestCart.id } })).toEqual(guestCart)
    expect(await quantities(guestCart.id)).toEqual({ "CART-MRG-A": 3, "CART-MRG-LOW": 2 })
  })

  it("koszyk gościa przejęty równolegle przez inne konto nie zostaje przepisany ani usunięty", async () => {
    const other = await prisma.user.create({
      data: { email: OTHER_USER_EMAIL, passwordHash: "test-not-a-real-hash" },
    })
    try {
      const userCart = await createUserCart([["CART-MRG-A", 4]])
      const guestCart = await createGuestCart(GUEST_TOKEN, [["CART-MRG-A", 3]])

      // Inne logowanie z tym samym cookie przejmuje koszyk gościa i trzyma blokadę wiersza, aż scalanie
      // tego użytkownika na nią czeka (sprawdzane w pg_blocking_pids); dopiero potem zatwierdza przejęcie.
      let merge!: Promise<void>
      await prisma.$transaction(async (tx) => {
        await tx.cart.update({
          where: { id: guestCart.id },
          data: { userId: other.id, guestToken: null, expiresAt: null },
        })
        const [{ pid }] = await tx.$queryRaw<[{ pid: number }]>`SELECT pg_backend_pid() AS pid`
        merge = mergeGuestIntoUser(GUEST_TOKEN, userId)
        await waitUntilBlockedBy(pid)
      })
      await merge

      expect(await quantities(userCart.id)).toEqual({ "CART-MRG-A": 4 })
      const taken = await prisma.cart.findUniqueOrThrow({ where: { id: guestCart.id } })
      expect(taken.userId).toBe(other.id)
      expect(await quantities(guestCart.id)).toEqual({ "CART-MRG-A": 3 })
    } finally {
      await prisma.cart.deleteMany({ where: { userId: other.id } })
      await prisma.user.delete({ where: { id: other.id } })
    }
  })
})

describe("loginAction - cookie gościa bez koszyka w bazie", () => {
  it.each([
    { name: "użytkownik z koszykiem", withUserCart: true },
    { name: "użytkownik bez koszyka", withUserCart: false },
  ])(
    "$name: cookie jest kasowane, koszyk użytkownika bez zmian, wynik z tym samym redirectTo",
    async ({ withUserCart }) => {
      const userCart = withUserCart ? await createUserCart([["CART-MRG-A", 4]]) : null
      const otherGuestCart = await createGuestCart(OTHER_GUEST_TOKEN, [["CART-MRG-LOW", 2]])
      cookieJar.guestToken = GUEST_TOKEN

      const result = await loginAction({ email: USER_EMAIL, password: PASSWORD }, "/products")

      expect(result).toEqual({ status: "success", data: { redirectTo: "/products" } })
      expect(cookieJar.guestToken).toBeUndefined()
      expect(cookieWrite).toHaveBeenCalledWith("delete", { name: "__dg_guest_cart", path: "/" })

      const after = await prisma.cart.findUnique({ where: { userId } })
      if (userCart) {
        expect(after?.id).toBe(userCart.id)
        expect(await quantities(userCart.id)).toEqual({ "CART-MRG-A": 4 })
      } else {
        expect(after).toBeNull()
      }
      // Cudzy koszyk gościa nietknięty.
      expect(await prisma.cart.findUniqueOrThrow({ where: { id: otherGuestCart.id } })).toEqual(
        otherGuestCart,
      )
      expect(await quantities(otherGuestCart.id)).toEqual({ "CART-MRG-LOW": 2 })
    },
  )
})

describe("loginAction - błąd scalania nie blokuje logowania", () => {
  const MERGE_ERROR_LOG = "[cart-merge] Nie udało się scalić koszyka gościa"

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("błąd scalania: logowanie kończy się sukcesem z tym samym redirectTo, cookie i oba koszyki zostają", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {})
    const userCart = await createUserCart([["CART-MRG-A", 4]])
    const guestCart = await createGuestCart(GUEST_TOKEN, [
      ["CART-MRG-A", 3],
      ["CART-MRG-LOW", 2],
    ])
    cookieJar.guestToken = GUEST_TOKEN
    mergeFault.enabled = true

    const result = await loginAction({ email: USER_EMAIL, password: PASSWORD }, "/products")

    expect(result).toEqual({ status: "success", data: { redirectTo: "/products" } })
    expect(errorLog).toHaveBeenCalledWith(
      MERGE_ERROR_LOG,
      expect.objectContaining({ message: "merge fault" }),
    )
    expect(cookieJar.guestToken).toBe(GUEST_TOKEN)
    expect(cookieWrite).not.toHaveBeenCalled()
    expect(await prisma.cart.findUniqueOrThrow({ where: { id: userCart.id } })).toEqual(userCart)
    expect(await quantities(userCart.id)).toEqual({ "CART-MRG-A": 4 })
    expect(await prisma.cart.findUniqueOrThrow({ where: { id: guestCart.id } })).toEqual(guestCart)
    expect(await quantities(guestCart.id)).toEqual({ "CART-MRG-A": 3, "CART-MRG-LOW": 2 })
  })

  it("błąd pobrania id użytkownika: ten sam wynik, log i zachowane cookie", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.spyOn(prisma.user, "findUnique").mockRejectedValueOnce(new Error("db down"))
    const guestCart = await createGuestCart(GUEST_TOKEN, [["CART-MRG-A", 2]])
    cookieJar.guestToken = GUEST_TOKEN

    const result = await loginAction({ email: USER_EMAIL, password: PASSWORD }, "/products")

    expect(result).toEqual({ status: "success", data: { redirectTo: "/products" } })
    expect(errorLog).toHaveBeenCalledWith(
      MERGE_ERROR_LOG,
      expect.objectContaining({ message: "db down" }),
    )
    expect(cookieJar.guestToken).toBe(GUEST_TOKEN)
    expect(cookieWrite).not.toHaveBeenCalled()
    expect(await prisma.cart.findUniqueOrThrow({ where: { id: guestCart.id } })).toEqual(guestCart)
    expect(await quantities(guestCart.id)).toEqual({ "CART-MRG-A": 2 })
  })

  it("udane logowanie, a brak konta o e-mailu z formularza: ten sam wynik, log i zachowane cookie", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {})
    const guestCart = await createGuestCart(GUEST_TOKEN, [["CART-MRG-A", 2]])
    cookieJar.guestToken = GUEST_TOKEN

    const result = await loginAction(
      { email: "cart-merge-nobody@desk-gear.test", password: PASSWORD },
      "/products",
    )

    expect(result).toEqual({ status: "success", data: { redirectTo: "/products" } })
    expect(errorLog).toHaveBeenCalledWith(MERGE_ERROR_LOG, expect.any(Error))
    expect(cookieJar.guestToken).toBe(GUEST_TOKEN)
    expect(cookieWrite).not.toHaveBeenCalled()
    expect(await prisma.cart.findUniqueOrThrow({ where: { id: guestCart.id } })).toEqual(guestCart)
    expect(await quantities(guestCart.id)).toEqual({ "CART-MRG-A": 2 })
  })
})
