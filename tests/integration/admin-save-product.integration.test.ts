import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL). Sesja (auth) i revalidatePath są mockowane jak w admin-change-order-status:
// next-auth i next/cache nie działają w node-owym Vitest.
type MockSession = { user: { id: string; role: "ADMIN" | "CUSTOMER" } } | null
const session = vi.hoisted(() => ({ value: null as MockSession }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => session.value),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

const revalidatePath = vi.hoisted(() => vi.fn())
vi.mock("next/cache", () => ({ revalidatePath }))

import { createProductAction } from "@/features/admin/actions/create-product.action"
import type { ProductFormInput } from "@/features/products/schemas"
import errors from "@/i18n/pl/common/errors.json"
import { prisma } from "@/lib/db/prisma"

const ADMIN_EMAIL = "admin-save-product-admin@desk-gear.test"
const CUSTOMER_EMAIL = "admin-save-product-customer@desk-gear.test"
const SLUG_PREFIX = "admin-save-product-"
const SKU_PREFIX = "ASP-"

let adminId: string
let customerId: string
let categoryId: string

function keyboard(sku: string, price = "199,9") {
  return {
    sku: `${SKU_PREFIX}${sku}`,
    price,
    stock: 5,
    attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" },
  } as const
}

function form(
  slug: string,
  variants: ProductFormInput["variants"],
  brand = "Acme",
): ProductFormInput {
  return {
    name: "Klawiatura testowa",
    slug: `${SLUG_PREFIX}${slug}`,
    categoryId,
    brand,
    description: "Opis klawiatury testowej do zapisu.",
    isActive: true,
    variants,
  }
}

async function purgeTestData() {
  await prisma.product.deleteMany({ where: { slug: { startsWith: SLUG_PREFIX } } })
  await prisma.user.deleteMany({ where: { email: { in: [ADMIN_EMAIL, CUSTOMER_EMAIL] } } })
}

async function storedBySlugPrefix() {
  return prisma.product.findMany({
    where: { slug: { startsWith: SLUG_PREFIX } },
    include: { variants: true },
    orderBy: { slug: "asc" },
  })
}

beforeAll(async () => {
  await purgeTestData()
  const admin = await prisma.user.create({
    data: { email: ADMIN_EMAIL, passwordHash: "test-not-a-real-hash", role: "ADMIN" },
  })
  const customer = await prisma.user.create({
    data: { email: CUSTOMER_EMAIL, passwordHash: "test-not-a-real-hash" },
  })
  adminId = admin.id
  customerId = customer.id
  categoryId = (await prisma.category.findFirstOrThrow({ where: { slug: "keyboards" } })).id
})

beforeEach(() => {
  session.value = { user: { id: adminId, role: "ADMIN" } }
  revalidatePath.mockClear()
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

describe("createProductAction", () => {
  it("zapisuje produkt ze wszystkimi wariantami, zwraca jego id, zapisuje pustą markę jako null i odświeża layout", async () => {
    const result = await createProductAction(
      form("ok", [keyboard("OK-1"), keyboard("OK-2", "250")], "   "),
    )

    expect(result.status).toBe("success")
    if (result.status !== "success") return
    const [product] = await storedBySlugPrefix()
    expect(product).toMatchObject({
      id: result.data.id,
      slug: `${SLUG_PREFIX}ok`,
      brand: null,
      categoryId,
      isActive: true,
    })
    expect(product!.variants.map((v) => v.sku).sort()).toEqual([
      `${SKU_PREFIX}OK-1`,
      `${SKU_PREFIX}OK-2`,
    ])
    const first = product!.variants.find((v) => v.sku === `${SKU_PREFIX}OK-1`)!
    expect(first.priceGross.toFixed(2)).toBe("199.90")
    expect(first.stockQuantity).toBe(5)
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout")
  })

  it("zajęty slug daje PRODUCT_SLUG_TAKEN przy slug, a zajęty SKU VARIANT_SKU_TAKEN przy wariancie, który go niesie, i nic nie zostaje zapisane", async () => {
    await createProductAction(form("taken", [keyboard("TAKEN-1")]))
    const before = await storedBySlugPrefix()

    const slugTaken = await createProductAction(form("taken", [keyboard("SLUG-NEW")]))
    const skuTaken = await createProductAction(
      form("sku-new", [keyboard("SKU-NEW"), keyboard("TAKEN-1")]),
    )

    expect(slugTaken).toMatchObject({
      status: "error",
      error: {
        type: "business",
        message: "errors.PRODUCT_SLUG_TAKEN",
        fieldErrors: [{ code: "PRODUCT_SLUG_TAKEN", path: ["slug"] }],
      },
    })
    expect(skuTaken).toMatchObject({
      status: "error",
      error: {
        type: "business",
        message: "errors.VARIANT_SKU_TAKEN",
        fieldErrors: [{ code: "VARIANT_SKU_TAKEN", path: ["variants.1.sku"] }],
      },
    })
    expect(errors.PRODUCT_SLUG_TAKEN).toBe("Ten slug jest już zajęty")
    expect(errors.VARIANT_SKU_TAKEN).toBe("Ten SKU jest już zajęty")
    expect(await storedBySlugPrefix()).toEqual(before)
    expect(await prisma.productVariant.count({ where: { sku: `${SKU_PREFIX}SLUG-NEW` } })).toBe(0)
    expect(await prisma.productVariant.count({ where: { sku: `${SKU_PREFIX}SKU-NEW` } })).toBe(0)
  })

  it("bez sesji zwraca UNAUTHORIZED, a z rolą inną niż ADMIN FORBIDDEN, i nic nie zapisuje", async () => {
    const before = await storedBySlugPrefix()

    session.value = null
    const guest = await createProductAction(form("guest", [keyboard("GUEST-1")]))
    session.value = { user: { id: customerId, role: "CUSTOMER" } }
    const customer = await createProductAction(form("customer", [keyboard("CUST-1")]))

    expect(guest).toMatchObject({
      status: "error",
      error: { type: "auth", message: "errors.UNAUTHORIZED" },
    })
    expect(customer).toMatchObject({
      status: "error",
      error: { type: "auth", message: "errors.FORBIDDEN" },
    })
    expect(await storedBySlugPrefix()).toEqual(before)
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})
