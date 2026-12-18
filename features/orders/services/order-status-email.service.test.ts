import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Zewnętrzny świat (baza, Resend, Sentry) mockowany factory-em; env mutowalny, bez walidacji procesu.
// Szablon maila zastąpiony, by sprawdzić, z jakim adresem przycisku wysyłka go buduje (R9).
const envMock = vi.hoisted(() => ({
  NODE_ENV: "test" as string,
  AUTH_URL: "https://deskgear.test",
}))
vi.mock("@/env", () => ({ env: envMock }))
vi.mock("../repositories/order.repository", () => ({ findOrderById: vi.fn() }))
vi.mock("@/lib/email/resend", () => ({ isEmailEnabled: vi.fn(), sendEmail: vi.fn() }))
vi.mock("@/lib/email/templates/order-status", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/email/templates/order-status")>()),
  OrderStatusEmail: vi.fn(() => null),
}))
vi.mock("@/lib/observability/report-error", () => ({ reportError: vi.fn() }))

import { isEmailEnabled, sendEmail } from "@/lib/email/resend"
import { OrderStatusEmail } from "@/lib/email/templates/order-status"
import { reportError } from "@/lib/observability/report-error"

import { findOrderById } from "../repositories/order.repository"
import { sendOrderStatusEmail } from "./order-status-email.service"

type FoundOrder = NonNullable<Awaited<ReturnType<typeof findOrderById>>>

const mockFind = vi.mocked(findOrderById)
const mockSend = vi.mocked(sendEmail)
const mockTemplate = vi.mocked(OrderStatusEmail)

function order(userId: string | null): FoundOrder {
  return {
    orderNumber: "DG-2026-0007",
    email: "klient@desk-gear.test",
    userId,
    locale: "pl",
  } as FoundOrder
}

describe("sendOrderStatusEmail", () => {
  let consoleError: ReturnType<typeof vi.spyOn>
  let consoleInfo: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    envMock.NODE_ENV = "test"
    mockFind.mockReset()
    mockSend.mockReset().mockResolvedValue(undefined)
    mockTemplate.mockClear()
    vi.mocked(isEmailEnabled).mockReset().mockReturnValue(true)
    vi.mocked(reportError).mockReset().mockResolvedValue(undefined)
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    consoleInfo = vi.spyOn(console, "info").mockImplementation(() => {})
  })

  afterEach(() => {
    consoleError.mockRestore()
    consoleInfo.mockRestore()
  })

  it.each([
    [
      "z kontem dostaje przycisk do strony zamówienia",
      "user-1",
      "https://deskgear.test/account/orders/DG-2026-0007",
    ],
    ["gościa nie dostaje przycisku", null, null],
  ])("mail zamówienia %s (R9)", async (_, userId, orderUrl) => {
    mockFind.mockResolvedValue(order(userId))

    await sendOrderStatusEmail("order-1", "DELIVERED")

    expect(mockTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "DELIVERED", orderUrl }),
    )
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "klient@desk-gear.test",
        subject: "Zamówienie DG-2026-0007 zostało doręczone",
      }),
    )
  })

  it("dla nieznanego id nie wysyła maila, loguje i raportuje błąd z tagiem źródła, bez wyjątku (R5.2)", async () => {
    mockFind.mockResolvedValue(null)

    await expect(sendOrderStatusEmail("missing-id", "SHIPPED")).resolves.toBeUndefined()

    expect(mockSend).not.toHaveBeenCalled()
    expect(consoleError.mock.calls.flat().map(String).join("\n")).toContain("missing-id")
    expect(reportError).toHaveBeenCalledWith(expect.any(Error), { source: "order-status-email" })
  })

  it.each([
    ["poza produkcją loguje numer i adresata", "development", true],
    ["na produkcji nic nie loguje", "production", false],
  ])("bez konfiguracji Resend nie wysyła maila i %s (R6)", async (_, nodeEnv, logs) => {
    envMock.NODE_ENV = nodeEnv
    vi.mocked(isEmailEnabled).mockReturnValue(false)
    mockFind.mockResolvedValue(order(null))

    await sendOrderStatusEmail("order-1", "SHIPPED")

    expect(mockSend).not.toHaveBeenCalled()
    if (logs) {
      const logged = consoleInfo.mock.calls.flat().map(String).join("\n")
      expect(logged).toContain("DG-2026-0007")
      expect(logged).toContain("klient@desk-gear.test")
    } else {
      expect(consoleInfo).not.toHaveBeenCalled()
    }
    expect(reportError).not.toHaveBeenCalled()
  })

  it("gdy wysyłka przez Resend zawodzi, kończy się bez wyjątku, loguje i raportuje błąd z tagiem źródła (R5.1)", async () => {
    const boom = new Error("Resend: application_error: boom")
    mockFind.mockResolvedValue(order("user-1"))
    mockSend.mockRejectedValue(boom)

    await expect(sendOrderStatusEmail("order-1", "SHIPPED")).resolves.toBeUndefined()

    expect(consoleError).toHaveBeenCalledWith("[order-status-email] Nie udało się wysłać maila", {
      orderId: "order-1",
      status: "SHIPPED",
      error: boom,
    })
    expect(reportError).toHaveBeenCalledWith(boom, { source: "order-status-email" })
  })
})
