import { NextIntlClientProvider } from "next-intl"
import { createElement, type ComponentProps, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

// Filtry i stan pusty to komponenty klienckie z useRouter; renderToStaticMarkup nie ma zamontowanego routera.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: vi.fn() }),
}))

import AdminOrdersPage from "@/app/admin/orders/(list)/page"
import { listOrdersForAdmin } from "@/features/orders/services/order.service"
import { messages } from "@/i18n/messages"
import { prisma } from "@/lib/db/prisma"

// Realna baza (Prisma → DATABASE_URL) ze wspólnymi zamówieniami seeda, więc test sprawdza tylko własne zamówienia:
// z zarezerwowanym prefiksem numeru i datami w 2099, przez które leżą na szczycie listy. Bez bezwzględnych liczb.
const PREFIX = "DG-9003-"
const ORD_PREFIX = "ORD-9003-"
const EMAIL = "admin-orders-list@desk-gear.test"
const ADDRESS = {
  fullName: "Jan Kowalski",
  line1: "ul. Testowa 1",
  city: "Warszawa",
  postalCode: "00-001",
  country: "Polska",
}
const number = (n: number) => `${PREFIX}${String(n).padStart(4, "0")}`

async function purgeTestData() {
  await prisma.order.deleteMany({
    where: {
      OR: [{ orderNumber: { startsWith: PREFIX } }, { orderNumber: { startsWith: ORD_PREFIX } }],
    },
  })
}

async function createOrder(
  n: number,
  createdAt: string,
  status: "PAID" | "SHIPPED",
  total: string,
  options: { orderNumber?: string; email?: string } = {},
) {
  await prisma.order.create({
    data: {
      orderNumber: options.orderNumber ?? number(n),
      userId: null,
      email: options.email ?? EMAIL,
      status,
      subtotal: total,
      shipping: "0.00",
      total,
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      createdAt: new Date(createdAt),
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

const render = async (page?: string, status?: string, from?: string, to?: string, q?: string) =>
  renderToStaticMarkup(
    withIntl(
      await AdminOrdersPage({
        searchParams: Promise.resolve({
          ...(page ? { page } : {}),
          ...(status ? { status } : {}),
          ...(from ? { from } : {}),
          ...(to ? { to } : {}),
          ...(q ? { q } : {}),
        }),
      }),
    ),
  )
const listed = (markup: string) =>
  [...markup.matchAll(/href="\/admin\/orders\/([^"?]+)[^"]*"/g)].map((m) => m[1])

beforeAll(async () => {
  await purgeTestData()
  // Zamówienia 1-22 co dzień od 2.01.2099, wstawione od końca, żeby kolejność nie wynikała z kolejności zapisu.
  for (let n = 22; n >= 1; n--) {
    const day = String(n + 1).padStart(2, "0")
    await createOrder(n, `2099-01-${day}T10:00:00Z`, "PAID", "100.00")
  }
  // Dwa najnowsze zamówienia o tej samej chwili: kolejność rozstrzyga numer malejąco.
  await createOrder(23, "2099-02-01T10:00:00Z", "SHIPPED", "250.50")
  await createOrder(24, "2099-02-01T10:00:00Z", "PAID", "75.00")
  // Brzegi dób Europe/Warsaw (lato, UTC+2) w 2098: doba 10.07 to 2098-07-09T22:00Z do 2098-07-10T22:00Z.
  await createOrder(31, "2098-07-09T21:59:59.999Z", "PAID", "10.00")
  await createOrder(32, "2098-07-09T22:00:00.000Z", "PAID", "10.00")
  await createOrder(33, "2098-07-10T21:59:59.999Z", "PAID", "10.00")
  await createOrder(34, "2098-07-10T22:00:00.000Z", "PAID", "10.00")
  await createOrder(35, "2098-07-11T12:00:00.000Z", "PAID", "10.00")
  // Szukanie: numery w obu formach (DG- i ORD-) i e-maile o różnej wielkości liter, w 2098-08 i 2098-09 (po dobach brzegowych, więc nie wpadają w ich zakresy).
  await createOrder(41, "2098-08-10T10:00:00Z", "PAID", "10.00", {
    email: "Szukam.Anna@desk-gear.test",
  })
  await createOrder(42, "2098-08-11T10:00:00Z", "SHIPPED", "10.00", {
    email: "inny.klient@desk-gear.test",
  })
  await createOrder(43, "2098-09-12T10:00:00Z", "PAID", "10.00", {
    orderNumber: "ORD-9003-0043",
    email: "szukam.bartek@desk-gear.test",
  })
  // Znaki wieloznaczne LIKE w tekście szukania: „_” i „%” mają znaczyć siebie, nie dowolny znak.
  await createOrder(51, "2098-10-10T10:00:00Z", "PAID", "10.00", {
    email: "ola_nowak@desk-gear.test",
  })
  await createOrder(52, "2098-10-11T10:00:00Z", "PAID", "10.00", {
    email: "olaxnowak@desk-gear.test",
  })
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

describe("lista zamówień admina", () => {
  it("zwraca zamówienia od najnowszego, przy równym czasie malejąco po numerze, po 20 na stronie, a stronę za ostatnią jako page > pageCount", async () => {
    const first = await listOrdersForAdmin({ page: 1 })

    expect(first.items).toHaveLength(20)
    expect(first.items.map((item) => item.orderNumber)).toEqual(
      [24, 23, ...Array.from({ length: 18 }, (_, i) => 22 - i)].map(number),
    )
    expect(first.total).toBeGreaterThanOrEqual(24)
    expect(first.page).toBe(1)
    expect(first.pageCount).toBeGreaterThanOrEqual(2)
    expect((first.pageCount - 1) * 20).toBeLessThan(first.total)
    expect(first.pageCount * 20).toBeGreaterThanOrEqual(first.total)

    const second = await listOrdersForAdmin({ page: 2 })
    expect(second.items.slice(0, 4).map((item) => item.orderNumber)).toEqual(
      [4, 3, 2, 1].map(number),
    )

    const beyond = await listOrdersForAdmin({ page: first.pageCount + 5 })
    expect(beyond.page).toBeGreaterThan(beyond.pageCount)
    expect(beyond.items).toEqual([])
  })

  it("pokazuje stronę /admin/orders jako tabelę z numerem-linkiem, datą, e-mailem, statusem i kwotą, z paginacją, a stronę za ostatnią przekierowuje na ostatnią", async () => {
    const { pageCount } = await listOrdersForAdmin({ page: 1 })

    const markup = await render()

    expect(markup).toMatch(/<h1[^>]*>Zamówienia<\/h1>/)
    expect(listed(markup)).toHaveLength(20)
    expect(listed(markup).slice(0, 3)).toEqual([number(24), number(23), number(22)])
    const row = markup.split("<tr").find((r) => r.includes(number(23)))!
    expect(row).toContain("01.02.2099, 11:00")
    expect(row).toContain(EMAIL)
    expect(row).toContain("Wysłane")
    expect(row).toContain("250,50")
    for (const column of ["Numer", "Data złożenia", "E-mail", "Status", "Kwota"]) {
      expect(markup).toMatch(new RegExp(`<th[^>]*scope="col"[^>]*>${column}</th>`))
    }
    expect(markup).toContain(`Strona 1 z ${pageCount}`)

    // Błędny page pokazuje stronę 1.
    expect(await render("abc")).toContain(`Strona 1 z ${pageCount}`)

    await expect(render(String(pageCount + 5))).rejects.toMatchObject({
      digest: expect.stringContaining(`/admin/orders?page=${pageCount}`),
    })
  })

  it("z filtrem statusu zwraca tylko zamówienia w tym statusie, a bez filtra wszystkie", async () => {
    const shipped = await listOrdersForAdmin({ page: 1, status: "SHIPPED" })
    expect(shipped.items.length).toBeGreaterThanOrEqual(1)
    expect(shipped.items.every((item) => item.status === "SHIPPED")).toBe(true)
    expect(shipped.items.map((item) => item.orderNumber)).toContain(number(23))
    expect(shipped.items.map((item) => item.orderNumber)).not.toContain(number(24))
    expect(shipped.total).toBeLessThan((await listOrdersForAdmin({ page: 1 })).total)

    const paid = await listOrdersForAdmin({ page: 1, status: "PAID" })
    expect(paid.items.every((item) => item.status === "PAID")).toBe(true)
    expect(paid.items.map((item) => item.orderNumber)).not.toContain(number(23))
    expect(paid.items[0]?.orderNumber).toBe(number(24))

    const cancelled = await listOrdersForAdmin({ page: 1, status: "CANCELLED" })
    expect(cancelled.items.map((item) => item.orderNumber)).not.toContain(number(23))
  })

  it("czyta status z adresu strony, trzyma go w linkach paginacji i czyta błędny status jako brak filtra", async () => {
    const markup = await render(undefined, "PAID")
    expect(listed(markup)).toContain(number(24))
    expect(listed(markup)).not.toContain(number(23))
    expect(markup).not.toContain("Wysłane</td>")
    expect(markup).toContain("/admin/orders?status=PAID&amp;page=2")

    // Błędny status to brak filtra.
    expect(listed(await render(undefined, "REFUNDED"))).toContain(number(23))
  })

  it("z datami Od i Do zwraca zamówienia od północy dnia Od do końca dnia Do w Europe/Warsaw, wraz z pierwszą i ostatnią chwilą tych dni", async () => {
    const own = (items: { orderNumber: string }[]) =>
      items.map((item) => item.orderNumber).filter((n) => n.startsWith(PREFIX))

    const oneDay = await listOrdersForAdmin({ page: 1, from: "2098-07-10", to: "2098-07-10" })
    expect(own(oneDay.items)).toEqual([number(33), number(32)])

    const twoDays = await listOrdersForAdmin({ page: 1, from: "2098-07-10", to: "2098-07-11" })
    expect(own(twoDays.items)).toEqual([number(35), number(34), number(33), number(32)])

    const nextDay = await listOrdersForAdmin({ page: 1, from: "2098-07-11", to: "2098-07-11" })
    expect(own(nextDay.items)).toEqual([number(35), number(34)])

    // Samo Od liczy wszystko od tego dnia: dzień 11.07 ma dokładnie 2 zamówienia (34 i 35) więcej niż od 12.07.
    const fromEleventh = await listOrdersForAdmin({ page: 1, from: "2098-07-11" })
    const fromTwelfth = await listOrdersForAdmin({ page: 1, from: "2098-07-12" })
    expect(fromEleventh.total - fromTwelfth.total).toBe(2)

    const onlyTo = await listOrdersForAdmin({ page: 1, to: "2098-07-09" })
    expect(own(onlyTo.items)).toEqual([number(31)])
  })

  it("zwraca pustą listę, gdy Od jest późniejsze niż Do", async () => {
    const reversed = await listOrdersForAdmin({ page: 1, from: "2098-07-11", to: "2098-07-10" })
    expect(reversed.items).toEqual([])
    expect(reversed.total).toBe(0)
  })

  it("czyta daty z adresu strony, trzyma je w linkach paginacji i czyta błędną datę jako brak filtra", async () => {
    const markup = await render(undefined, undefined, "2098-07-10", "2098-07-10")
    expect(listed(markup)).toEqual([number(33), number(32)])

    const wide = await render(undefined, undefined, "2099-01-01")
    expect(wide).toContain("/admin/orders?from=2099-01-01&amp;page=2")

    // Nieistniejąca data to brak filtra, więc w liście są zamówienia spoza tego dnia.
    expect(listed(await render(undefined, undefined, "2099-02-30"))).toContain(number(24))
  })

  it("z tekstem szukania zwraca zamówienia, których numer (DG- i ORD-) lub e-mail go zawiera, bez względu na wielkość liter", async () => {
    const numbers = async (q: string, extra: object = {}) =>
      (await listOrdersForAdmin({ page: 1, q, ...extra })).items.map((item) => item.orderNumber)

    // E-mail, wielkość liter pomijana: oba e-maile ze „szukam”, ale nie trzeci.
    expect(await numbers("SZUKAM.")).toEqual(["ORD-9003-0043", number(41)])
    expect(await numbers("szukam.anna")).toEqual([number(41)])
    // Numer w obu formach.
    expect(await numbers("dg-9003-0042")).toEqual([number(42)])
    expect(await numbers("ORD-9003-0043")).toEqual(["ORD-9003-0043"])
    expect(await numbers("ord-9003")).toEqual(["ORD-9003-0043"])
    // Fragment numeru obejmuje wszystkie własne zamówienia z tym prefiksem.
    expect(await numbers("DG-9003-004")).toEqual([number(42), number(41)])
    // Brak dopasowania.
    expect(await numbers("nie-ma-takiego-zamowienia-xyz")).toEqual([])
    const none = await listOrdersForAdmin({ page: 1, q: "nie-ma-takiego-zamowienia-xyz" })
    expect(none.total).toBe(0)
  })

  it("traktuje „_”, „%” i „\\” w tekście szukania dosłownie, a nie jako wzorzec", async () => {
    const numbers = async (q: string) =>
      (await listOrdersForAdmin({ page: 1, q })).items.map((item) => item.orderNumber)

    expect(await numbers("ola_nowak")).toEqual([number(51)])
    expect(await numbers("ola%nowak")).toEqual([])
    expect(await numbers("ola\\_nowak")).toEqual([])
  })

  it("łączy szukanie ze statusem i datami (AND)", async () => {
    const numbers = async (filters: object) =>
      (await listOrdersForAdmin({ page: 1, ...filters })).items.map((item) => item.orderNumber)

    expect(
      await numbers({
        q: "desk-gear.test",
        status: "SHIPPED",
        from: "2098-08-01",
        to: "2098-12-31",
      }),
    ).toEqual([number(42)])
    expect(await numbers({ q: "szukam", status: "SHIPPED" })).toEqual([])
    expect(await numbers({ q: "szukam", from: "2098-09-01", to: "2098-09-30" })).toEqual([
      "ORD-9003-0043",
    ])
    expect(await numbers({ q: "szukam", from: "2098-08-01", to: "2098-08-31" })).toEqual([
      number(41),
    ])
  })

  it("czyta tekst szukania z adresu strony i trzyma go w linkach paginacji", async () => {
    const markup = await render(undefined, undefined, undefined, undefined, "  szukam  ")
    expect(listed(markup)).toEqual(["ORD-9003-0043", number(41)])

    // „9003” pasuje do wszystkich własnych zamówień (ponad 20), więc jest druga strona z q w linku.
    const wide = await render(undefined, undefined, undefined, undefined, "9003")
    expect(listed(wide)).toHaveLength(20)
    expect(wide).toContain("/admin/orders?q=9003&amp;page=2")
  })
})
