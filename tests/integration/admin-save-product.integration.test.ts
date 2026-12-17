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

// UTApi to obce API UploadThing (R12): usuwanie plików zdjętych obrazków jest mockowane, a błędy idą do reportError.
const deleteFiles = vi.hoisted(() => vi.fn())
vi.mock("uploadthing/server", () => ({
  UTApi: class {
    deleteFiles = deleteFiles
  },
}))
const reportError = vi.hoisted(() => vi.fn(async () => undefined))
vi.mock("@/lib/observability/report-error", () => ({ reportError }))

// Token UploadThing z .env.local (jeśli jest) nie wpływa na test: każdy test ustawia własny przez nakładkę na env.
const envOverrides = vi.hoisted(() => ({}) as Record<string, string | undefined>)
vi.mock("@/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/env")>()
  const env = new Proxy(actual.env, {
    get: (target, key: string) => (key in envOverrides ? envOverrides[key] : target[key as never]),
  })
  return { env }
})

import { createProductAction } from "@/features/admin/actions/create-product.action"
import { updateProductAction } from "@/features/admin/actions/update-product.action"
import {
  findByIdForAdmin,
  findLeafCategories,
  findMany,
} from "@/features/products/repositories/product.repository"
import { listProductsSchema, type ProductFormInput } from "@/features/products/schemas"
import { getBySlug, getProductForAdmin } from "@/features/products/services/product.service"
import errors from "@/i18n/pl/common/errors.json"
import { prisma } from "@/lib/db/prisma"

const ADMIN_EMAIL = "admin-save-product-admin@desk-gear.test"
const CUSTOMER_EMAIL = "admin-save-product-customer@desk-gear.test"
const SLUG_PREFIX = "admin-save-product-"
const SKU_PREFIX = "ASP-"

// Token naszej aplikacji UploadThing: base64 z JSON-em z appId, z którego składa się adres https://<appId>.ufs.sh/f/<key>.
const UFS_APP_ID = "aspappid"
const UFS_TOKEN = Buffer.from(
  JSON.stringify({ apiKey: "sk_live_test", appId: UFS_APP_ID, regions: ["sea1"] }),
).toString("base64")
const ufsImage = (key: string) => ({ url: `https://${UFS_APP_ID}.ufs.sh/f/${key}`, key })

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
    images: [],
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
  deleteFiles.mockReset()
  deleteFiles.mockResolvedValue({ success: true, deletedCount: 1 })
  reportError.mockClear()
  envOverrides.UPLOADTHING_TOKEN = UFS_TOKEN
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

  it("zapisuje wgrane obrazki {url, key} razem z produktem (path = url, uploadKey = key, position, isPrimary, alt), a lista z id istniejącego obrazka daje PRODUCT_IMAGES_INVALID przy images i produkt nie powstaje; pusta lista zapisuje produkt bez obrazków", async () => {
    const before = await storedBySlugPrefix()
    const foreign = await seedProduct("create-foreign", { skus: ["CREATE-FOREIGN"] })
    const foreignImage = await prisma.productImage.create({
      data: {
        productId: foreign.id,
        path: "/images/products/asp-create-foreign.jpg",
        alt: "Obcy",
        isPrimary: true,
      },
      select: { id: true },
    })
    const foreignBefore = await storedById(foreign.id)
    const first = ufsImage("aspcreatefirst")
    const second = ufsImage("aspcreatesecond")

    const rejected = await createProductAction({
      ...form("create-with-images", [keyboard("CWI-1")], BRAND_NO_IMAGES),
      images: [first, foreignImage.id],
    })
    const withUploaded = await createProductAction({
      ...form("create-uploaded", [keyboard("CUP-1")], BRAND_NEW_IMAGE),
      name: "Klawiatura z wgranymi zdjęciami",
      images: [first, second],
    })
    const created = await createProductAction(
      form("create-no-images", [keyboard("CNI-1")], BRAND_NO_IMAGES),
    )

    expect(rejected).toMatchObject({
      status: "error",
      error: {
        type: "business",
        message: "errors.PRODUCT_IMAGES_INVALID",
        fieldErrors: [{ code: "PRODUCT_IMAGES_INVALID", path: ["images"] }],
      },
    })
    expect(errors.PRODUCT_IMAGES_INVALID).toMatch(/zdjęć/)
    expect(
      await prisma.product.count({ where: { slug: `${SLUG_PREFIX}create-with-images` } }),
    ).toBe(0)
    expect(await prisma.productVariant.count({ where: { sku: `${SKU_PREFIX}CWI-1` } })).toBe(0)
    expect(await storedById(foreign.id)).toEqual(foreignBefore)
    expect(await prisma.productImage.count({ where: { id: foreignImage.id } })).toBe(1)

    expect(withUploaded.status).toBe("success")
    if (withUploaded.status !== "success") return
    const rows = await prisma.productImage.findMany({
      where: { productId: withUploaded.data.id },
      orderBy: { position: "asc" },
    })
    expect(rows.map((r) => [r.path, r.uploadKey, r.position, r.isPrimary, r.alt])).toEqual([
      [first.url, first.key, 0, true, "Klawiatura z wgranymi zdjęciami, zdjęcie 1"],
      [second.url, second.key, 1, false, "Klawiatura z wgranymi zdjęciami, zdjęcie 2"],
    ])
    const card = (await findMany({ ...listProductsSchema.parse({}), brand: [BRAND_NEW_IMAGE] }))
      .items[0]!
    expect(card.primaryImage).toEqual({
      path: first.url,
      alt: "Klawiatura z wgranymi zdjęciami, zdjęcie 1",
    })
    expect((await getBySlug(`${SLUG_PREFIX}create-uploaded`)).images.map((i) => i.path)).toEqual([
      first.url,
      second.url,
    ])

    expect(created.status).toBe("success")
    if (created.status !== "success") return
    expect(await prisma.productImage.count({ where: { productId: created.data.id } })).toBe(0)
    const bare = (await findMany({ ...listProductsSchema.parse({}), brand: [BRAND_NO_IMAGES] }))
      .items[0]!
    expect(bare).toMatchObject({ id: created.data.id, primaryImage: null })
    expect((await getBySlug(`${SLUG_PREFIX}create-no-images`)).images).toEqual([])
    expect((await storedBySlugPrefix()).length).toBe(before.length + 3)
  })

  it("wgrany obrazek z obcego hosta, z niezgodnym kluczem albo bez UPLOADTHING_TOKEN daje PRODUCT_IMAGES_INVALID przy images i produkt nie powstaje", async () => {
    const before = await storedBySlugPrefix()
    const save = (images: ProductFormInput["images"]) =>
      createProductAction({ ...form("create-bad-image", [keyboard("CBI-1")]), images })

    const foreignHost = await save([{ url: "https://evil.test/f/aspkey", key: "aspkey" }])
    const otherApp = await save([{ url: "https://otherapp.ufs.sh/f/aspkey", key: "aspkey" }])
    const wrongKey = await save([{ ...ufsImage("aspkey"), key: "inny-klucz" }])
    envOverrides.UPLOADTHING_TOKEN = undefined
    const noToken = await save([ufsImage("aspkey")])

    for (const result of [foreignHost, otherApp, wrongKey, noToken]) {
      expect(result).toMatchObject({
        status: "error",
        error: {
          type: "business",
          message: "errors.PRODUCT_IMAGES_INVALID",
          fieldErrors: [{ code: "PRODUCT_IMAGES_INVALID", path: ["images"] }],
        },
      })
    }
    expect(await storedBySlugPrefix()).toEqual(before)
    expect(await prisma.productVariant.count({ where: { sku: `${SKU_PREFIX}CBI-1` } })).toBe(0)
    expect(revalidatePath).not.toHaveBeenCalled()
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

// Produkt zapisany wprost w bazie, z `isFeatured` (R10), z trzema wariantami o stanie 5; edycja ma go zmienić przez akcję.
const BRAND_PLP = "AspPlpBrand"
const BRAND_IMAGES = "AspImagesBrand"
const BRAND_NO_IMAGES = "AspNoImagesBrand"
const BRAND_NEW_IMAGE = "AspNewImageBrand"

async function seedProduct(slug: string, options: { brand?: string; skus: string[] }) {
  return prisma.product.create({
    data: {
      slug: `${SLUG_PREFIX}${slug}`,
      name: "Klawiatura do edycji",
      description: "Opis klawiatury do edycji w teście.",
      brand: options.brand ?? "Stara marka",
      categoryId,
      isActive: true,
      isFeatured: true,
      variants: {
        create: options.skus.map((sku) => ({
          sku: `${SKU_PREFIX}${sku}`,
          priceGross: "100.00",
          stockQuantity: 5,
          attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" },
        })),
      },
    },
    include: { variants: { orderBy: { sku: "asc" } } },
  })
}

async function storedById(id: string) {
  return prisma.product.findUniqueOrThrow({
    where: { id },
    include: { variants: { orderBy: { sku: "asc" } } },
  })
}

describe("updateProductAction", () => {
  it("aktualizuje pola produktu i warianty z id, dodaje wariant bez id, nie usuwa niewysłanego, zachowuje isFeatured, zapisuje pustą markę jako null i odświeża layout", async () => {
    const product = await seedProduct("edit-ok", { skus: ["EDIT-1", "EDIT-2", "EDIT-3"] })
    const [v1, v2, v3] = product.variants
    const oldSlug = product.slug

    const result = await updateProductAction(product.id, {
      ...form("edit-ok-renamed", [
        { id: v1!.id, ...keyboard("EDIT-1-NEW", "249,5"), stock: 0 },
        { id: v2!.id, ...keyboard("EDIT-2") },
        keyboard("EDIT-4", "75"),
      ]),
      name: "Klawiatura po edycji",
      brand: "   ",
      isActive: true,
    })

    expect(result).toEqual({ status: "success", data: { id: product.id } })
    const stored = await storedById(product.id)
    expect(stored).toMatchObject({
      slug: `${SLUG_PREFIX}edit-ok-renamed`,
      name: "Klawiatura po edycji",
      brand: null,
      isFeatured: true,
    })
    const bySku = new Map(stored.variants.map((v) => [v.sku, v]))
    expect([...bySku.keys()].sort()).toEqual([
      `${SKU_PREFIX}EDIT-1-NEW`,
      `${SKU_PREFIX}EDIT-2`,
      `${SKU_PREFIX}EDIT-3`,
      `${SKU_PREFIX}EDIT-4`,
    ])
    const updated = bySku.get(`${SKU_PREFIX}EDIT-1-NEW`)!
    expect(updated.id).toBe(v1!.id)
    expect(updated.priceGross.toFixed(2)).toBe("249.50")
    expect(updated.stockQuantity).toBe(0)
    expect(bySku.get(`${SKU_PREFIX}EDIT-2`)!.id).toBe(v2!.id)
    expect(bySku.get(`${SKU_PREFIX}EDIT-3`)!.id).toBe(v3!.id)
    const added = bySku.get(`${SKU_PREFIX}EDIT-4`)!
    expect(added.productId).toBe(product.id)
    expect(added.priceGross.toFixed(2)).toBe("75.00")
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout")

    await expect(getBySlug(oldSlug)).rejects.toMatchObject({
      digest: expect.stringContaining("NEXT_HTTP_ERROR_FALLBACK;404"),
    })
    await expect(getBySlug(stored.slug)).resolves.toMatchObject({ slug: stored.slug })
  })

  it("zapisuje obrazki z listy: position 0..n-1, isPrimary tylko pierwszy (także gdy główny się zmienia), alt wg wzoru, usuwa obrazek spoza listy, a karta PLP i galeria PDP idą za nowym pierwszym", async () => {
    const product = await seedProduct("edit-images", { brand: BRAND_IMAGES, skus: ["IMG-1"] })
    // Zapisane jak w seedzie: stary alt, A główny na pozycji 0; edycja ma dać głównego C i usunąć D.
    const stored: Record<string, { id: string }> = {}
    for (const [position, key] of ["A", "B", "C", "D"].entries()) {
      stored[key] = await prisma.productImage.create({
        data: {
          productId: product.id,
          path: `/images/products/asp-img-${key.toLowerCase()}.jpg`,
          alt: "Stary opis",
          position,
          isPrimary: position === 0,
        },
        select: { id: true },
      })
    }
    const other = await seedProduct("edit-images-other", { skus: ["IMG-OTHER"] })
    const otherImage = await prisma.productImage.create({
      data: {
        productId: other.id,
        path: "/images/products/asp-other.jpg",
        alt: "Obcy",
        isPrimary: true,
      },
      select: { id: true },
    })
    const plp = () => findMany({ ...listProductsSchema.parse({}), brand: [BRAND_IMAGES] })

    const result = await updateProductAction(product.id, {
      ...form("edit-images", [{ id: product.variants[0]!.id, ...keyboard("IMG-1") }], BRAND_IMAGES),
      name: "Klawiatura ze zdjęciami",
      images: [stored.C!.id, stored.A!.id, stored.B!.id],
    })

    expect(result).toEqual({ status: "success", data: { id: product.id } })
    const rows = await prisma.productImage.findMany({
      where: { productId: product.id },
      orderBy: { position: "asc" },
    })
    expect(rows.map((r) => [r.id, r.position, r.isPrimary, r.alt])).toEqual([
      [stored.C!.id, 0, true, "Klawiatura ze zdjęciami, zdjęcie 1"],
      [stored.A!.id, 1, false, "Klawiatura ze zdjęciami, zdjęcie 2"],
      [stored.B!.id, 2, false, "Klawiatura ze zdjęciami, zdjęcie 3"],
    ])
    expect(await prisma.productImage.count({ where: { id: stored.D!.id } })).toBe(0)
    expect(await prisma.productImage.count({ where: { id: otherImage.id } })).toBe(1)
    expect((await plp()).items[0]!.primaryImage).toEqual({
      path: "/images/products/asp-img-c.jpg",
      alt: "Klawiatura ze zdjęciami, zdjęcie 1",
    })
    const detail = await getBySlug(`${SLUG_PREFIX}edit-images`)
    expect(detail.images.map((i) => i.path)).toEqual([
      "/images/products/asp-img-c.jpg",
      "/images/products/asp-img-a.jpg",
      "/images/products/asp-img-b.jpg",
    ])
  })

  it("zapisuje nowy obrazek {url, key} jako wiersz z path = url i uploadKey = key na pozycji z listy, obok zapisanych, a karta PLP i galeria PDP idą za nowym pierwszym", async () => {
    const product = await seedProduct("edit-new-image", { brand: BRAND_NEW_IMAGE, skus: ["NEW-1"] })
    const stored: Record<string, { id: string }> = {}
    for (const [position, key] of ["A", "B"].entries()) {
      stored[key] = await prisma.productImage.create({
        data: {
          productId: product.id,
          path: `/images/products/asp-new-${key.toLowerCase()}.jpg`,
          alt: "Stary opis",
          position,
          isPrimary: position === 0,
        },
        select: { id: true },
      })
    }
    const first = ufsImage("aspkeyfirst")
    const last = ufsImage("aspkeylast")

    const result = await updateProductAction(product.id, {
      ...form(
        "edit-new-image",
        [{ id: product.variants[0]!.id, ...keyboard("NEW-1") }],
        BRAND_NEW_IMAGE,
      ),
      name: "Klawiatura z nowymi zdjęciami",
      images: [first, stored.A!.id, last],
    })

    expect(result).toEqual({ status: "success", data: { id: product.id } })
    const rows = await prisma.productImage.findMany({
      where: { productId: product.id },
      orderBy: { position: "asc" },
    })
    expect(rows.map((r) => [r.path, r.uploadKey, r.position, r.isPrimary, r.alt])).toEqual([
      [first.url, first.key, 0, true, "Klawiatura z nowymi zdjęciami, zdjęcie 1"],
      [
        "/images/products/asp-new-a.jpg",
        null,
        1,
        false,
        "Klawiatura z nowymi zdjęciami, zdjęcie 2",
      ],
      [last.url, last.key, 2, false, "Klawiatura z nowymi zdjęciami, zdjęcie 3"],
    ])
    expect(rows[1]!.id).toBe(stored.A!.id)
    expect(await prisma.productImage.count({ where: { id: stored.B!.id } })).toBe(0)
    const card = (await findMany({ ...listProductsSchema.parse({}), brand: [BRAND_NEW_IMAGE] }))
      .items[0]!
    expect(card.primaryImage).toEqual({
      path: first.url,
      alt: "Klawiatura z nowymi zdjęciami, zdjęcie 1",
    })
    const detail = await getBySlug(`${SLUG_PREFIX}edit-new-image`)
    expect(detail.images.map((i) => i.path)).toEqual([
      first.url,
      "/images/products/asp-new-a.jpg",
      last.url,
    ])
  })

  it("po zapisie usuwa przez UTApi plik obrazka zdjętego z produktu (tylko z uploadKey), błąd usunięcia idzie do logu i reportError bez psucia zapisu, a obrazek z seeda i odrzucony zapis nie wołają UTApi", async () => {
    const product = await seedProduct("edit-cleanup", { skus: ["CLEAN-1"] })
    const variantId = product.variants[0]!.id
    const mk = (key: string, uploadKey: string | null, position: number) =>
      prisma.productImage.create({
        data: {
          productId: product.id,
          path: uploadKey ? ufsImage(uploadKey).url : `/images/products/asp-clean-${key}.jpg`,
          uploadKey,
          alt: "Stary opis",
          position,
          isPrimary: position === 0,
        },
        select: { id: true },
      })
    const seed = await mk("seed", null, 0)
    const uploadedA = await mk("a", "aspcleana", 1)
    const uploadedB = await mk("b", "aspcleanb", 2)
    const uploadedC = await mk("c", "aspcleanc", 3)
    const save = (images: ProductFormInput["images"]) =>
      updateProductAction(product.id, {
        ...form("edit-cleanup", [{ id: variantId, ...keyboard("CLEAN-1") }]),
        images,
      })
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined)

    // R12.1: zdjęty obrazek z uploadKey, plik usuwany po zapisie; obrazek z seeda zostaje na liście.
    const removed = await save([seed.id, uploadedB.id, uploadedC.id])
    expect(removed).toEqual({ status: "success", data: { id: product.id } })
    expect(deleteFiles).toHaveBeenCalledTimes(1)
    expect(deleteFiles).toHaveBeenCalledWith(["aspcleana"], { keyType: "fileKey" })
    expect(await prisma.productImage.count({ where: { id: uploadedA.id } })).toBe(0)
    expect(reportError).not.toHaveBeenCalled()

    // R12.2: UTApi rzuca, a zapis zostaje w bazie, błąd w logu i reportError.
    deleteFiles.mockClear()
    deleteFiles.mockRejectedValue(new Error("UploadThing niedostępny"))
    const failed = await save([seed.id, uploadedC.id])
    expect(failed).toEqual({ status: "success", data: { id: product.id } })
    expect(deleteFiles).toHaveBeenCalledWith(["aspcleanb"], { keyType: "fileKey" })
    expect(await prisma.productImage.count({ where: { id: uploadedB.id } })).toBe(0)
    expect(reportError).toHaveBeenCalledTimes(1)
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ message: "UploadThing niedostępny" }),
      {
        source: "uploadthing-delete-files",
      },
    )
    expect(consoleError).toHaveBeenCalled()

    // R12.2: UTApi odpowiada success=false, tak samo nie psuje zapisu.
    deleteFiles.mockReset()
    deleteFiles.mockResolvedValue({ success: false, deletedCount: 0 })
    reportError.mockClear()
    const bad = await save([seed.id])
    expect(bad).toEqual({ status: "success", data: { id: product.id } })
    expect(reportError).toHaveBeenCalledTimes(1)
    expect(await prisma.productImage.count({ where: { id: uploadedC.id } })).toBe(0)

    // R12.3: zdjęty obrazek z seeda tylko znika z bazy.
    deleteFiles.mockReset()
    deleteFiles.mockResolvedValue({ success: true, deletedCount: 1 })
    reportError.mockClear()
    const seedOnly = await save([])
    expect(seedOnly).toEqual({ status: "success", data: { id: product.id } })
    expect(await prisma.productImage.count({ where: { productId: product.id } })).toBe(0)
    expect(deleteFiles).not.toHaveBeenCalled()

    // Odrzucony zapis (obcy host nowego obrazka) niczego nie usuwa.
    const spare = await mk("spare", "aspcleanspare", 0)
    const rejected = await save([{ url: "https://evil.test/f/aspkey", key: "aspkey" }])
    expect(rejected).toMatchObject({ status: "error", error: { type: "business" } })
    expect(deleteFiles).not.toHaveBeenCalled()
    expect(await prisma.productImage.count({ where: { id: spare.id } })).toBe(1)

    // Zapisany klucz wysłany ponownie jako {url, key} zastępuje wiersz, ale jego plik zostaje w UploadThing.
    const resent = await save([ufsImage("aspcleanspare")])
    expect(resent).toEqual({ status: "success", data: { id: product.id } })
    expect(deleteFiles).not.toHaveBeenCalled()
    expect(
      await prisma.productImage.findMany({
        where: { productId: product.id },
        select: { uploadKey: true },
      }),
    ).toEqual([{ uploadKey: "aspcleanspare" }])
    consoleError.mockRestore()
  })

  it("nowy obrazek z obcego hosta, z niezgodnym kluczem albo bez UPLOADTHING_TOKEN daje PRODUCT_IMAGES_INVALID przy images, a produkt, warianty i obrazki zostają bez zmian", async () => {
    const product = await seedProduct("edit-bad-new-image", { skus: ["BAD-1"] })
    const own = await prisma.productImage.create({
      data: {
        productId: product.id,
        path: "/images/products/asp-bad-own.jpg",
        alt: "Stary opis",
        isPrimary: true,
      },
      select: { id: true },
    })
    const snapshot = async () => ({
      product: await storedById(product.id),
      images: await prisma.productImage.findMany({ where: { productId: product.id } }),
    })
    const before = await snapshot()
    const save = (images: ProductFormInput["images"]) =>
      updateProductAction(product.id, {
        ...form("edit-bad-new-image", [{ id: product.variants[0]!.id, ...keyboard("BAD-1-NEW") }]),
        name: "Nie powinno się zapisać",
        images,
      })

    const foreignHost = await save([own.id, { url: "https://evil.test/f/aspkey", key: "aspkey" }])
    const otherApp = await save([
      own.id,
      { url: "https://otherapp.ufs.sh/f/aspkey", key: "aspkey" },
    ])
    const wrongKey = await save([own.id, { ...ufsImage("aspkey"), key: "inny-klucz" }])
    envOverrides.UPLOADTHING_TOKEN = undefined
    const noToken = await save([own.id, ufsImage("aspkey")])

    for (const result of [foreignHost, otherApp, wrongKey, noToken]) {
      expect(result).toMatchObject({
        status: "error",
        error: {
          type: "business",
          message: "errors.PRODUCT_IMAGES_INVALID",
          fieldErrors: [{ code: "PRODUCT_IMAGES_INVALID", path: ["images"] }],
        },
      })
    }
    expect(await snapshot()).toEqual(before)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("obcy id albo obrazek innego produktu na liście daje PRODUCT_IMAGES_INVALID przy images, a brak pola images błąd walidacji przy images, i w obu przypadkach produkt, jego warianty i obrazki obu produktów zostają bez zmian", async () => {
    const product = await seedProduct("edit-foreign-images", { skus: ["FOR-1"] })
    const other = await seedProduct("edit-foreign-images-other", { skus: ["FOR-OTHER"] })
    const own = await prisma.productImage.create({
      data: {
        productId: product.id,
        path: "/images/products/asp-for-own.jpg",
        alt: "Stary opis",
        isPrimary: true,
      },
      select: { id: true },
    })
    const otherImage = await prisma.productImage.create({
      data: {
        productId: other.id,
        path: "/images/products/asp-for-other.jpg",
        alt: "Obcy",
        isPrimary: true,
      },
      select: { id: true },
    })
    const snapshot = async () => ({
      product: await storedById(product.id),
      other: await storedById(other.id),
      images: await prisma.productImage.findMany({
        where: { id: { in: [own.id, otherImage.id] } },
        orderBy: { path: "asc" },
      }),
    })
    const before = await snapshot()
    const input = (images: string[]) => ({
      ...form("edit-foreign-images", [{ id: product.variants[0]!.id, ...keyboard("FOR-1-NEW") }]),
      name: "Nie powinno się zapisać",
      images,
    })

    const unknown = await updateProductAction(
      product.id,
      input([own.id, "0a1b2c3d-0000-4000-8000-0000000000ff"]),
    )
    const foreign = await updateProductAction(product.id, input([otherImage.id, own.id]))
    const withoutImages: Partial<ProductFormInput> = input([])
    delete withoutImages.images
    const missing = await updateProductAction(product.id, withoutImages as ProductFormInput)

    for (const result of [unknown, foreign]) {
      expect(result).toMatchObject({
        status: "error",
        error: {
          type: "business",
          message: "errors.PRODUCT_IMAGES_INVALID",
          fieldErrors: [{ code: "PRODUCT_IMAGES_INVALID", path: ["images"] }],
        },
      })
    }
    expect(missing).toMatchObject({
      status: "error",
      error: { type: "validation", fieldErrors: [{ path: ["images"] }] },
    })
    expect(errors.PRODUCT_IMAGES_INVALID).toMatch(/zdjęć/)
    expect(await snapshot()).toEqual(before)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("produkt wyłączony przez edycję znika z zapytania PLP", async () => {
    const product = await seedProduct("edit-plp", { brand: BRAND_PLP, skus: ["PLP-1"] })
    const plp = () => findMany({ ...listProductsSchema.parse({}), brand: [BRAND_PLP] })
    expect((await plp()).items.map((i) => i.id)).toEqual([product.id])

    const result = await updateProductAction(product.id, {
      ...form("edit-plp", [{ id: product.variants[0]!.id, ...keyboard("PLP-1") }], BRAND_PLP),
      isActive: false,
    })

    expect(result.status).toBe("success")
    expect((await plp()).items).toEqual([])
  })

  it("slug lub SKU zajęty przez inny produkt daje błąd pola, a SKU własnego wariantu nie koliduje; nic z edycji nie zostaje zapisane", async () => {
    const other = await seedProduct("edit-other", { skus: ["OTHER-1"] })
    const product = await seedProduct("edit-taken", { skus: ["MINE-1", "MINE-2"] })
    const [m1, m2] = product.variants
    const before = await storedById(product.id)
    const otherBefore = await storedById(other.id)

    const slugTaken = await updateProductAction(product.id, {
      ...form("edit-other", [{ id: m1!.id, ...keyboard("MINE-1-NEW") }]),
      name: "Nie powinno się zapisać",
    })
    const skuTaken = await updateProductAction(product.id, {
      ...form("edit-taken-new", [
        { id: m1!.id, ...keyboard("MINE-1-NEW") },
        { id: m2!.id, ...keyboard("OTHER-1") },
      ]),
      name: "Nie powinno się zapisać",
    })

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
    expect(await storedById(product.id)).toEqual(before)
    expect(await storedById(other.id)).toEqual(otherBefore)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("bez sesji zwraca UNAUTHORIZED, a z rolą inną niż ADMIN FORBIDDEN, i produkt się nie zmienia", async () => {
    const product = await seedProduct("edit-auth", { skus: ["AUTH-1"] })
    const before = await storedById(product.id)
    const input = {
      ...form("edit-auth-renamed", [{ id: product.variants[0]!.id, ...keyboard("AUTH-1") }]),
      name: "Nie powinno się zapisać",
    }

    session.value = null
    const guest = await updateProductAction(product.id, input)
    session.value = { user: { id: customerId, role: "CUSTOMER" } }
    const customer = await updateProductAction(product.id, input)

    expect(guest).toMatchObject({
      status: "error",
      error: { type: "auth", message: "errors.UNAUTHORIZED" },
    })
    expect(customer).toMatchObject({
      status: "error",
      error: { type: "auth", message: "errors.FORBIDDEN" },
    })
    expect(await storedById(product.id)).toEqual(before)
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})

describe("getProductForAdmin", () => {
  it("zwraca produkt z kategorią, wariantami (id, SKU, cena jako Money, stan, atrybuty) i obrazkami (id, path) wg position, także wyłączony, a dla nieznanego id repozytorium zwraca null", async () => {
    const product = await seedProduct("get-by-id", { skus: ["GET-1", "GET-2"] })
    await prisma.product.update({ where: { id: product.id }, data: { isActive: false } })
    // Wstawione w innej kolejności niż position: wynik ma iść wg position, nie wg wstawienia ani id.
    const stored: { id: string; path: string; position: number }[] = []
    for (const position of [2, 0, 1]) {
      const image = await prisma.productImage.create({
        data: {
          productId: product.id,
          path: `/images/products/asp-${position}.jpg`,
          alt: "Stary opis",
          position,
          isPrimary: position === 0,
        },
      })
      stored.push({ id: image.id, path: image.path, position })
    }
    const withoutImages = await seedProduct("get-by-id-bare", { skus: ["GET-BARE"] })

    const detail = await getProductForAdmin(product.id)
    const bare = await getProductForAdmin(withoutImages.id)

    expect(detail).toEqual({
      id: product.id,
      slug: `${SLUG_PREFIX}get-by-id`,
      name: "Klawiatura do edycji",
      brand: "Stara marka",
      description: "Opis klawiatury do edycji w teście.",
      isActive: false,
      category: { id: categoryId, name: "Klawiatury" },
      images: [0, 1, 2].map((position) => {
        const image = stored.find((i) => i.position === position)!
        return { id: image.id, path: `/images/products/asp-${position}.jpg` }
      }),
      variants: product.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        price: "100.00",
        stock: 5,
        attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" },
      })),
    })
    expect(bare.images).toEqual([])
    expect(await findByIdForAdmin("0a1b2c3d-0000-4000-8000-0000000000ff")).toBeNull()
  })
})

describe("findLeafCategories", () => {
  it("zwraca każdą kategorię-liść z kategorią nadrzędną, bez działów nadrzędnych", async () => {
    const leaves = await findLeafCategories()

    const keyboards = leaves.find((leaf) => leaf.id === categoryId)
    expect(keyboards).toMatchObject({
      name: "Klawiatury",
      slug: "keyboards",
      parent: { name: "Peryferia" },
    })
    expect(leaves.every((leaf) => leaf.parent !== null)).toBe(true)
    expect(leaves.map((leaf) => leaf.name)).not.toContain("Peryferia")
  })
})
