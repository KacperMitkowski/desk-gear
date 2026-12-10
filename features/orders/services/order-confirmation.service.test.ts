import { beforeEach, describe, expect, it, vi } from "vitest"

// Zewnętrzny świat (baza, Resend, Sentry) mockowany factory-em; env stały, bez walidacji procesu.
vi.mock("@/env", () => ({ env: { NODE_ENV: "test", AUTH_URL: "http://localhost:3000" } }))
vi.mock("../repositories/order.repository", () => ({ findOrderByNumber: vi.fn() }))
vi.mock("@/lib/email/resend", () => ({ isEmailEnabled: vi.fn(), sendEmail: vi.fn() }))
vi.mock("@/lib/email/templates/order-confirmation", () => ({ OrderConfirmationEmail: vi.fn() }))
vi.mock("@/lib/observability/report-error", () => ({ reportError: vi.fn() }))

import { isEmailEnabled, sendEmail } from "@/lib/email/resend"
import { reportError } from "@/lib/observability/report-error"

import { findOrderByNumber } from "../repositories/order.repository"
import { sendOrderConfirmation } from "./order-confirmation.service"

const mockFind = vi.mocked(findOrderByNumber)
const mockSend = vi.mocked(sendEmail)

describe("sendOrderConfirmation", () => {
  let consoleError: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    mockFind.mockReset()
    mockSend.mockReset()
    vi.mocked(isEmailEnabled).mockReset().mockReturnValue(true)
    vi.mocked(reportError).mockReset().mockResolvedValue(undefined)
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
  })

  it("raportuje brak zamówienia do Sentry, loguje go i kończy się bez błędu", async () => {
    mockFind.mockResolvedValue(null)

    await expect(sendOrderConfirmation("DG-404")).resolves.toBeUndefined()

    expect(reportError).toHaveBeenCalledTimes(1)
    const [error] = vi.mocked(reportError).mock.calls[0] ?? []
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toContain("DG-404")
    expect(consoleError).toHaveBeenCalled()
    expect(mockSend).not.toHaveBeenCalled()
  })

  it("raportuje porażkę wysyłki maila do Sentry, loguje ją i kończy się bez błędu", async () => {
    const boom = new Error("resend down")
    mockFind.mockResolvedValue({
      orderNumber: "DG-1",
      email: "a@b.pl",
      userId: null,
    } as unknown as Awaited<ReturnType<typeof findOrderByNumber>>)
    mockSend.mockRejectedValue(boom)

    await expect(sendOrderConfirmation("DG-1")).resolves.toBeUndefined()

    expect(reportError).toHaveBeenCalledTimes(1)
    expect(vi.mocked(reportError).mock.calls[0]?.[0]).toBe(boom)
    expect(consoleError).toHaveBeenCalled()
  })
})
