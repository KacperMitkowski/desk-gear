import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

// Język żądania; strona czyta go z getLocale(), a teksty bierze z tłumacza PL (komunikaty EN tu nie są potrzebne).
const intl = vi.hoisted(() => ({ locale: "pl" }))

// Sesja i serwis zamówień to granica z bazą i cookies; podrzędne komponenty strony działają naprawdę.
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: "user-1" } })),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))
vi.mock("@/features/orders/services/order.service", () => ({ getOrderForViewer: vi.fn() }))
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl")
  const { messages } = await import("@/i18n/messages")
  return {
    getLocale: async () => intl.locale,
    getTranslations: async (namespace?: string) =>
      createTranslator({
        locale: "pl",
        messages: messages as never,
        namespace: namespace as never,
      }),
  }
})
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children: React.ReactNode }) => (
    <a href={typeof href === "string" ? href : "#"} {...rest}>
      {children}
    </a>
  ),
}))

import { getOrderForViewer } from "@/features/orders/services/order.service"
import type { OrderView } from "@/features/orders/types"
import { toMoney } from "@/lib/money/types"
import { renderWithIntl } from "@/tests/intl"

import AccountOrderDetailsPage from "./page"

const mockGetOrderForViewer = vi.mocked(getOrderForViewer)

const ORDER: OrderView = {
  id: "order-1",
  orderNumber: "DG-2026-0007",
  userId: "user-1",
  email: "jan@example.com",
  status: "PAID",
  locale: "pl",
  // 12:05 w Warszawie (lato, UTC+2).
  createdAt: new Date("2026-07-01T10:05:00Z"),
  statusHistory: [{ status: "PAID", changedAt: new Date("2026-07-02T08:30:00Z") }],
  shippingMethod: "COURIER",
  shippingAddress: {
    fullName: "Jan Kowalski",
    line1: "ul. Testowa 1",
    city: "Warszawa",
    postalCode: "00-001",
    country: "Polska",
  },
  invoice: null,
  subtotal: toMoney("39.98"),
  shipping: toMoney("0.00"),
  total: toMoney("39.98"),
  items: [],
}

async function renderPage(locale: "pl" | "en") {
  intl.locale = locale
  mockGetOrderForViewer.mockResolvedValue(ORDER)
  const element = await AccountOrderDetailsPage({
    params: Promise.resolve({ orderNumber: ORDER.orderNumber }),
  })
  renderWithIntl(element, { locale })
}

describe("AccountOrderDetailsPage: data złożenia", () => {
  beforeEach(() => {
    mockGetOrderForViewer.mockReset()
    intl.locale = "pl"
  })

  it("w „en” pokazuje datę złożenia w formacie dd/MM/yyyy, HH:mm", async () => {
    await renderPage("en")

    expect(screen.getByText("01/07/2026, 12:05")).toBeInTheDocument()
    expect(screen.queryByText("01.07.2026, 12:05")).not.toBeInTheDocument()
  })

  it("w „pl” pokazuje datę złożenia w formacie dd.MM.yyyy, HH:mm", async () => {
    await renderPage("pl")

    expect(screen.getByText("01.07.2026, 12:05")).toBeInTheDocument()
  })
})
