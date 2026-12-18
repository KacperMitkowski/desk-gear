import { NextIntlClientProvider } from "next-intl"
import { createElement, type ComponentProps, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/uploadthing/delete-files", () => ({ deleteUploadThingFiles: vi.fn() }))

// Filtry to komponent kliencki z useRouter; renderToStaticMarkup nie ma zamontowanego routera.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: vi.fn() }),
}))

import AdminProductsPage from "@/app/admin/products/(list)/page"
import {
  ADMIN_PRODUCT_SORTS,
  type AdminProductSort,
} from "@/features/products/admin-product-filters"
import { listProductsForAdmin } from "@/features/products/services/product.service"
import { messages } from "@/i18n/messages"
import { prisma } from "@/lib/db/prisma"

// Realna baza (Prisma → DATABASE_URL) ze wspólnymi produktami seeda, więc test sprawdza tylko własne produkty:
// z zarezerwowanym prefiksem sluga i datami w 2099, przez które leżą na szczycie listy. Bez bezwzględnych liczb.
const SLUG = "t2-admin-list-"
const CATEGORY_SLUG = "t2-admin-list-category"
const OTHER_CATEGORY_SLUG = "t2-admin-list-category-other"
// Kategoria z typem (liść) jest w seedzie; test tylko się upewnia, że istnieje, i jej nie usuwa.
const LEAF_SLUG = "mice"
const slug = (n: number) => `${SLUG}${String(n).padStart(2, "0")}`
const name = (n: number) => `Produkt T2 ${String(n).padStart(2, "0")}`
// Jawne id, żeby remis `createdAt` rozstrzygał znany porządek (id rosnąco).
const id = (n: number) => `00000000-0000-7000-8000-0000000002${String(n).padStart(2, "0")}`

async function purgeTestData() {
  await prisma.product.deleteMany({ where: { slug: { startsWith: SLUG } } })
  await prisma.category.deleteMany({
    where: { slug: { in: [CATEGORY_SLUG, OTHER_CATEGORY_SLUG] } },
  })
}

async function createProduct(
  n: number,
  createdAt: string,
  categoryId: string,
  options: {
    isActive?: boolean
    brand?: string | null
    name?: string
    sku?: string
    variants?: { price: string; stock: number }[]
  } = {},
) {
  const variants = options.variants ?? [{ price: "100.00", stock: 1 }]
  await prisma.product.create({
    data: {
      id: id(n),
      slug: slug(n),
      name: options.name ?? name(n),
      description: "Opis produktu testowego listy admina.",
      brand: options.brand === undefined ? "MarkaT2" : options.brand,
      categoryId,
      isActive: options.isActive ?? true,
      createdAt: new Date(createdAt),
      variants: {
        create: variants.map((v, i) => ({
          sku: options.sku ?? `T2AL-${n}-${i}`,
          attributes: {},
          priceGross: v.price,
          stockQuantity: v.stock,
        })),
      },
    },
  })
}

// Komponenty klienckie strony używają useTranslations: w aplikacji kontekst daje provider z layoutu, tu go podajemy.
function withIntl(element: ReactNode) {
  type ProviderProps = ComponentProps<typeof NextIntlClientProvider>
  const props: Omit<ProviderProps, "children"> = {
    locale: "pl",
    timeZone: "Europe/Warsaw",
    messages: messages as never,
  }
  return createElement(NextIntlClientProvider, props as ProviderProps, element)
}

const render = async (page?: string, extra: Record<string, string> = {}) =>
  renderToStaticMarkup(
    withIntl(
      await AdminProductsPage({
        searchParams: Promise.resolve({ ...(page ? { page } : {}), ...extra }),
      }),
    ),
  )
const rowOf = (markup: string, n: number) => markup.split("<tr").find((r) => r.includes(name(n)))!

let categoryId: string
let otherCategoryId: string

beforeAll(async () => {
  await purgeTestData()
  const category = await prisma.category.create({
    data: { slug: CATEGORY_SLUG, name: "Kategoria T2" },
  })
  // Produkty 1-21 co dzień od 1.03.2099, wstawione od końca, żeby kolejność nie wynikała z kolejności zapisu.
  for (let n = 21; n >= 1; n--) {
    await createProduct(n, `2099-03-${String(n).padStart(2, "0")}T10:00:00Z`, category.id)
  }
  // Produkt 22: wyłączony i bez wariantów. 23 i 24: ta sama chwila, najnowsze, więc kolejność rozstrzyga id.
  await createProduct(22, "2099-03-22T10:00:00Z", category.id, { isActive: false, variants: [] })
  await createProduct(23, "2099-04-01T10:00:00Z", category.id, {
    variants: [{ price: "59.00", stock: 4 }],
  })
  await createProduct(24, "2099-04-01T10:00:00Z", category.id, {
    isActive: false,
    brand: null,
    variants: [
      { price: "249.99", stock: 5 },
      { price: "10.00", stock: 2 },
      { price: "100.50", stock: 0 },
    ],
  })
  // Produkty 25-28 do szukania, z datą w 2001, żeby nie przesuwały kolejności listy. 28 to wabik: dopasowałby się,
  // gdyby „%”, „_” albo „\” działały jak znaki specjalne wzorca.
  await createProduct(25, "2001-01-01T10:00:00Z", category.id, { name: "Wilgotnosc 100% UX" })
  await createProduct(26, "2001-01-02T10:00:00Z", category.id, { name: "Podkladka a_b" })
  await createProduct(27, "2001-01-03T10:00:00Z", category.id, {
    name: "Klawiatura a\\b",
    sku: "T2AL-ZEBRA-27",
  })
  await createProduct(28, "2001-01-04T10:00:00Z", category.id, { name: "Zestaw axb ab 1000 UX" })
  // Produkty 29 (aktywny) i 30 (wyłączony) w innej kategorii, do filtrów.
  const other = await prisma.category.create({
    data: { slug: OTHER_CATEGORY_SLUG, name: "Kategoria T4" },
  })
  await createProduct(29, "2001-02-01T10:00:00Z", other.id)
  await createProduct(30, "2001-02-02T10:00:00Z", other.id, { isActive: false })
  otherCategoryId = other.id
  categoryId = category.id
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

describe("lista produktów admina", () => {
  it("zwraca aktywne i wyłączone produkty od najnowszego, przy równym czasie rosnąco po id, po 20 na stronie, z kategorią, marką, liczbą wariantów, zakresem cen i sumą stanów", async () => {
    const first = await listProductsForAdmin({ page: 1 })

    expect(first.items).toHaveLength(20)
    expect(first.items.map((item) => item.name)).toEqual(
      [23, 24, ...Array.from({ length: 18 }, (_, i) => 22 - i)].map(name),
    )
    expect(first.total).toBeGreaterThanOrEqual(24)
    expect(first.page).toBe(1)
    expect(first.pageCount).toBeGreaterThanOrEqual(2)
    expect((first.pageCount - 1) * 20).toBeLessThan(first.total)
    expect(first.pageCount * 20).toBeGreaterThanOrEqual(first.total)

    const [single, multi, noVariants] = [
      first.items[0],
      first.items[1],
      first.items.find((item) => item.name === name(22))!,
    ]
    expect(single).toMatchObject({
      category: "Kategoria T2",
      brand: "MarkaT2",
      variantCount: 1,
      priceFrom: "59.00",
      priceTo: "59.00",
      stock: 4,
      isActive: true,
    })
    expect(multi).toMatchObject({
      brand: null,
      variantCount: 3,
      priceFrom: "10.00",
      priceTo: "249.99",
      stock: 7,
      isActive: false,
    })
    expect(noVariants).toMatchObject({
      variantCount: 0,
      priceFrom: null,
      priceTo: null,
      stock: 0,
      isActive: false,
    })

    const second = await listProductsForAdmin({ page: 2 })
    expect(second.items.slice(0, 4).map((item) => item.name)).toEqual([4, 3, 2, 1].map(name))

    const beyond = await listProductsForAdmin({ page: first.pageCount + 5 })
    expect(beyond.page).toBeGreaterThan(beyond.pageCount)
    expect(beyond.items).toEqual([])
  })

  it("pokazuje na stronie /admin/products produkty z bazy w tabeli z paginacją, a stronę za ostatnią przekierowuje na ostatnią z zachowanym filtrem", async () => {
    const { pageCount } = await listProductsForAdmin({ page: 1 })

    const markup = await render()

    expect(markup).toMatch(/<h1[^>]*>Produkty<\/h1>/)
    expect(markup.match(/scope="row"/g)).toHaveLength(20)
    const multi = rowOf(markup, 24)
    expect(multi).toContain("Kategoria T2")
    expect(multi).toContain("10,00")
    expect(multi).toContain("249,99")
    expect(markup).toContain(`Strona 1 z ${pageCount}`)

    const active = await listProductsForAdmin({ page: 1, status: "active" })
    await expect(render(String(active.pageCount + 5), { status: "active" })).rejects.toMatchObject({
      digest: expect.stringContaining(`/admin/products?status=active&page=${active.pageCount}`),
    })
  })

  it("szuka po nazwie, slugu i SKU wariantu bez względu na wielkość liter, a „%”, „_” i „\” dopasowuje dosłownie", async () => {
    const names = async (q: string) =>
      (await listProductsForAdmin({ page: 1, q })).items.map((item) => item.name)

    expect(await names("PODKLADKA")).toEqual(["Podkladka a_b"])
    expect(await names("T2-ADMIN-LIST-26")).toEqual(["Podkladka a_b"])
    expect(await names("zebra-27")).toEqual(["Klawiatura a\\b"])
    expect(await names("100%")).toEqual(["Wilgotnosc 100% UX"])
    expect(await names("a_b")).toEqual(["Podkladka a_b"])
    expect(await names("a\\b")).toEqual(["Klawiatura a\\b"])
    expect(await names("t2al-nie-ma-takiego")).toEqual([])

    const matched = await listProductsForAdmin({ page: 1, q: "zebra-27" })
    expect(matched).toMatchObject({ total: 1, page: 1, pageCount: 1 })

    const markup = await render(undefined, { q: "zebra-27" })
    expect(markup.match(/scope="row"/g)).toHaveLength(1)
    expect(markup).toContain("Klawiatura a")
  })

  it("filtruje po kategorii i po statusie (osobno i razem) oraz oferuje jako kategorie tylko liście z typem", async () => {
    const names = async (filters: {
      category?: string
      status?: "all" | "active" | "deactivated"
    }) => (await listProductsForAdmin({ page: 1, ...filters })).items.map((item) => item.name)

    expect(await names({ category: otherCategoryId })).toEqual([name(30), name(29)])
    expect(await names({ category: otherCategoryId, status: "active" })).toEqual([name(29)])
    expect(await names({ category: otherCategoryId, status: "deactivated" })).toEqual([name(30)])
    expect(await names({ category: otherCategoryId, status: "all" })).toHaveLength(2)

    const activeOnly = await listProductsForAdmin({
      page: 1,
      category: categoryId,
      status: "active",
    })
    expect(activeOnly.items.every((item) => item.isActive)).toBe(true)
    expect(activeOnly.items.map((item) => item.name)).toContain(name(23))
    expect(activeOnly.items.map((item) => item.name)).not.toContain(name(24))
    const deactivated = await listProductsForAdmin({
      page: 1,
      category: categoryId,
      status: "deactivated",
    })
    expect(deactivated.items.map((item) => item.name)).toEqual([name(24), name(22)])
    expect(deactivated.total).toBe(2)

    const leaf = await prisma.category.upsert({
      where: { slug: LEAF_SLUG },
      update: {},
      create: { slug: LEAF_SLUG, name: "Myszki" },
    })
    const { categories } = await listProductsForAdmin({ page: 1 })
    expect(categories.map((category) => category.id)).toContain(leaf.id)
    expect(categories.map((category) => category.id)).not.toContain(categoryId)
    expect(categories.map((category) => category.id)).not.toContain(otherCategoryId)

    const markup = await render(undefined, { category: otherCategoryId, status: "active" })
    expect(markup.match(/scope="row"/g)).toHaveLength(1)
    expect(markup).toContain(name(29))
    expect(markup).not.toContain(name(30))
  })

  it("sortuje po nazwie, dacie utworzenia i łącznym stanie w obu kierunkach, z remisem po id, bez powtórzeń między stronami", async () => {
    // Kategoria testowa ma produkty 1-28 (22 bez wariantów, więc ze stanem 0). Stany: 24 → 7, 23 → 4, reszta 1.
    const ids = async (sort: AdminProductSort, page: number) =>
      (await listProductsForAdmin({ page, category: categoryId, sort })).items.map(
        (item) => item.id,
      )
    const range = (from: number, to: number) =>
      Array.from({ length: to - from + 1 }, (_, i) => from + i)
    const expected = (order: number[], page: number) =>
      order.slice((page - 1) * 20, page * 20).map(id)

    const orders: Record<AdminProductSort, number[]> = {
      "name-asc": [27, 26, ...range(1, 24), 25, 28],
      "name-desc": [28, 25, ...range(1, 24).reverse(), 26, 27],
      "created-asc": [25, 26, 27, 28, ...range(1, 24)],
      "created-desc": [23, 24, 22, ...range(1, 21).reverse(), 28, 27, 26, 25],
      "stock-asc": [22, ...range(1, 21), 25, 26, 27, 28, 23, 24],
      "stock-desc": [24, 23, ...range(1, 21), 25, 26, 27, 28, 22],
    }
    for (const sort of ADMIN_PRODUCT_SORTS) {
      expect(await ids(sort, 1), sort).toEqual(expected(orders[sort], 1))
      expect(await ids(sort, 2), sort).toEqual(expected(orders[sort], 2))
    }
    expect(
      (await listProductsForAdmin({ page: 1, category: categoryId, sort: "stock-desc" })).total,
    ).toBe(28)

    const markup = await render(undefined, { category: categoryId, sort: "stock-desc" })
    expect(markup.indexOf(name(24))).toBeLessThan(markup.indexOf(name(23)))
    expect(markup).toContain(`category=${categoryId}&amp;sort=stock-asc`)
    expect(markup).toContain(`category=${categoryId}&amp;sort=stock-desc&amp;page=2`)
  })
})
