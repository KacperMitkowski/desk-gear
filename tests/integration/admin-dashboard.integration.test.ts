import { renderToStaticMarkup } from "react-dom/server"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania. Strona /admin nie czyta sesji (pilnuje jej layout),
// więc render samej strony nie wymaga mocka auth.
import AdminPage from "@/app/admin/(dashboard)/page"
import { getDashboardData } from "@/features/admin/dashboard.data"
import { prisma } from "@/lib/db/prisma"

const NUMBER_PREFIX = "DG-9051-"
const EMAIL = "admin-dashboard@desk-gear.test"
const ADDRESS = {
  fullName: "Jan Kowalski",
  line1: "ul. Testowa 1",
  city: "Warszawa",
  postalCode: "00-001",
  country: "Polska",
}

const PRODUCT_PREFIX = "0000 DG-9051 "
const CATEGORY_SLUG = "dg-9051-low-stock"

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { orderNumber: { startsWith: NUMBER_PREFIX } } })
  // Warianty znikają kaskadą razem z produktem.
  await prisma.product.deleteMany({ where: { slug: { startsWith: "dg-9051-" } } })
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
}

async function createProduct(
  name: string,
  isActive: boolean,
  variants: { stock: number; attributes?: Record<string, string> }[],
) {
  const category = await prisma.category.upsert({
    where: { slug: CATEGORY_SLUG },
    create: { slug: CATEGORY_SLUG, name: "DG-9051 low stock" },
    update: {},
  })
  const slug = `dg-9051-${name.replace(PRODUCT_PREFIX, "").toLowerCase().replaceAll(" ", "-")}`
  await prisma.product.create({
    data: {
      slug,
      name,
      description: "Produkt testowy dashboardu",
      isActive,
      categoryId: category.id,
      variants: {
        create: variants.map((variant, index) => ({
          sku: `${slug}-${index}`,
          attributes: { categoryType: "keyboard", ...variant.attributes },
          priceGross: "10.00",
          stockQuantity: variant.stock,
        })),
      },
    },
  })
}

let sequence = 0
async function createOrder(
  status: "PENDING" | "PAID" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED",
  createdAt?: string,
) {
  sequence += 1
  await prisma.order.create({
    data: {
      orderNumber: `${NUMBER_PREFIX}${String(sequence).padStart(4, "0")}`,
      email: EMAIL,
      status,
      subtotal: "10.00",
      shipping: "0.00",
      total: "10.00",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      ...(createdAt ? { createdAt: new Date(createdAt) } : {}),
    },
  })
}

function tileNumber(markup: string, label: string): number {
  const text = markup.replace(/<[^>]*>/g, " ")
  const match = new RegExp(String.raw`${label}\s+(\d+)`).exec(text)
  if (!match) throw new Error(`Brak kafelka „${label}” z liczbą na stronie`)
  return Number(match[1])
}

beforeAll(purgeTestData)
afterAll(purgeTestData)

describe("dane dashboardu panelu", () => {
  it("liczy zamówienia każdego statusu od początku dnia i tygodnia Europe/Warsaw do teraz, także w tygodniu ze zmianą czasu", async () => {
    // Niedziela 25.10.2020 21:00 w Warszawie (UTC+1, po zmianie na czas zimowy o 03:00 → 02:00).
    // Początek dnia: 00:00 UTC+2 = 24.10 22:00Z. Początek tygodnia: poniedziałek 19.10 00:00 UTC+2 = 18.10 22:00Z.
    const now = new Date("2020-10-25T20:00:00Z")
    await createOrder("PENDING", "2020-10-25T10:00:00Z") // dziś
    await createOrder("CANCELLED", "2020-10-24T22:00:00Z") // dokładnie początek dnia: wlicza się
    await createOrder("PAID", "2020-10-24T21:59:59Z") // tuż przed początkiem dnia: tylko tydzień
    await createOrder("PAID", "2020-10-20T10:00:00Z") // wcześniej w tygodniu
    await createOrder("PAID", "2020-10-18T22:00:00Z") // dokładnie początek tygodnia: wlicza się
    await createOrder("PAID", "2020-10-18T21:59:59Z") // tuż przed początkiem tygodnia: poza oboma
    await createOrder("PAID", "2020-10-25T20:00:01Z") // po „teraz”: poza oboma

    const data = await getDashboardData(now)

    expect(data).toMatchObject({ ordersToday: 2, ordersThisWeek: 5 })
  })

  it("liczy wszystkie zamówienia każdego statusu, bez okna czasu, w kolejności enuma", async () => {
    const before = (await getDashboardData()).statusCounts
    await createOrder("PENDING", "2020-01-15T10:00:00Z") // dawno temu: też się liczy
    await createOrder("PAID")
    await createOrder("PAID", "2020-01-16T10:00:00Z")
    await createOrder("PROCESSING")
    await createOrder("DELIVERED", "2020-01-17T10:00:00Z")
    await createOrder("CANCELLED")

    const after = (await getDashboardData()).statusCounts

    expect(after.map((entry) => entry.status)).toEqual([
      "PENDING",
      "PAID",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
    ])
    const added = after.map((entry, index) => entry.count - before[index]!.count)
    expect(added).toEqual([1, 2, 1, 0, 1, 1])
  })

  it("liczy warianty o stanie <= 5 aktywnych produktów i podaje atrybuty tekstem jak koszyk", async () => {
    const before = (await getDashboardData()).lowStockCount
    await createProduct(`${PRODUCT_PREFIX}Low`, true, [
      { stock: 0, attributes: { layout: "TKL", color: "Czarny" } },
      { stock: 5 },
    ])
    await createProduct(`${PRODUCT_PREFIX}Enough`, true, [{ stock: 6 }])
    await createProduct(`${PRODUCT_PREFIX}Inactive`, false, [{ stock: 0 }])

    const data = await getDashboardData()

    expect(data.lowStockCount).toBe(before + 2)
    // Atrybuty w JSONB są zapisane w kolejności długość klucza, potem alfabet: color przed layout.
    expect(data.lowStockVariants[0]).toMatchObject({
      productName: `${PRODUCT_PREFIX}Low`,
      attributes: "Kolor: Czarny · Układ: TKL",
      stock: 0,
    })
    expect(data.lowStockVariants.map((entry) => entry.productName)).not.toContain(
      `${PRODUCT_PREFIX}Inactive`,
    )
  })

  it("lista niskiego stanu ma najwyżej 10 pozycji, rosnąco po stanie, a przy równym stanie po nazwie produktu", async () => {
    // Własne produkty ze stanem 0, których nazwy sortują się przed każdym innym produktem testowym
    // i seeda, więc test nie zależy od danych poprzedniego testu.
    await createProduct(`${PRODUCT_PREFIX}A Sort Beta`, true, [{ stock: 0 }])
    await createProduct(`${PRODUCT_PREFIX}A Sort Alfa`, true, [{ stock: 0 }])
    for (let index = 0; index < 11; index += 1) {
      await createProduct(`${PRODUCT_PREFIX}Many ${String(index).padStart(2, "0")}`, true, [
        { stock: 3 },
      ])
    }

    const { lowStockVariants, lowStockCount } = await getDashboardData()

    expect(lowStockVariants).toHaveLength(10)
    expect(lowStockCount).toBeGreaterThan(10)
    expect(lowStockVariants.slice(0, 2).map((entry) => entry.productName)).toEqual([
      `${PRODUCT_PREFIX}A Sort Alfa`,
      `${PRODUCT_PREFIX}A Sort Beta`,
    ])
    const stocks = lowStockVariants.map((entry) => entry.stock)
    expect(stocks).toEqual([...stocks].sort((a, b) => a - b))
  })

  it("bez argumentu liczy od bieżącej chwili, a strona /admin czyta dane świeżo przy każdym renderze", async () => {
    const before = await getDashboardData()
    const markupBefore = renderToStaticMarkup(await AdminPage())

    await createOrder("PENDING")

    const after = await getDashboardData()
    const markupAfter = renderToStaticMarkup(await AdminPage())
    expect(after.ordersToday).toBe(before.ordersToday + 1)
    expect(after.ordersThisWeek).toBe(before.ordersThisWeek + 1)
    expect(tileNumber(markupAfter, "Zamówienia dziś")).toBe(
      tileNumber(markupBefore, "Zamówienia dziś") + 1,
    )
    // R1: sekcja niskiego stanu leży pod sekcją statusów i pokazuje liczbę wszystkich wariantów.
    expect(markupAfter.indexOf("Zamówienia według statusu")).toBeGreaterThan(-1)
    expect(markupAfter.indexOf("Niski stan magazynowy")).toBeGreaterThan(
      markupAfter.indexOf("Zamówienia według statusu"),
    )
    expect(markupAfter).toContain(`Liczba wariantów: ${after.lowStockCount}`)
  })
})
