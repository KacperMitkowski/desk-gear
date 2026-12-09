import { renderToStaticMarkup } from "react-dom/server"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import AdminProductsPage from "@/app/admin/products/(list)/page"
import { listProductsForAdmin } from "@/features/products/services/product.service"
import { prisma } from "@/lib/db/prisma"

// Realna baza (Prisma → DATABASE_URL) ze wspólnymi produktami seeda, więc test sprawdza tylko własne produkty:
// z zarezerwowanym prefiksem sluga i datami w 2099, przez które leżą na szczycie listy. Bez bezwzględnych liczb.
const SLUG = "t2-admin-list-"
const CATEGORY_SLUG = "t2-admin-list-category"
const slug = (n: number) => `${SLUG}${String(n).padStart(2, "0")}`
const name = (n: number) => `Produkt T2 ${String(n).padStart(2, "0")}`
// Jawne id, żeby remis `createdAt` rozstrzygał znany porządek (id rosnąco).
const id = (n: number) => `00000000-0000-7000-8000-0000000002${String(n).padStart(2, "0")}`

async function purgeTestData() {
  await prisma.product.deleteMany({ where: { slug: { startsWith: SLUG } } })
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
}

async function createProduct(
  n: number,
  createdAt: string,
  categoryId: string,
  options: {
    isActive?: boolean
    brand?: string | null
    variants?: { price: string; stock: number }[]
  } = {},
) {
  const variants = options.variants ?? [{ price: "100.00", stock: 1 }]
  await prisma.product.create({
    data: {
      id: id(n),
      slug: slug(n),
      name: name(n),
      description: "Opis produktu testowego listy admina.",
      brand: options.brand === undefined ? "MarkaT2" : options.brand,
      categoryId,
      isActive: options.isActive ?? true,
      createdAt: new Date(createdAt),
      variants: {
        create: variants.map((v, i) => ({
          sku: `T2AL-${n}-${i}`,
          attributes: {},
          priceGross: v.price,
          stockQuantity: v.stock,
        })),
      },
    },
  })
}

const render = async (page?: string, extra: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await AdminProductsPage({
      searchParams: Promise.resolve({ ...(page ? { page } : {}), ...extra }),
    }),
  )
const rowOf = (markup: string, n: number) => markup.split("<tr").find((r) => r.includes(name(n)))!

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

    await expect(render(String(pageCount + 5), { status: "active" })).rejects.toMatchObject({
      digest: expect.stringContaining(`/admin/products?status=active&page=${pageCount}`),
    })
  })
})
