import { beforeEach, describe, expect, it, vi } from "vitest"

import { isEmailEnabled, sendEmail } from "@/lib/email/resend"
import { reportError } from "@/lib/observability/report-error"

import { requestPasswordReset } from "./request-password-reset.service"

vi.mock("@/env", () => ({ env: { AUTH_URL: "https://shop.test", NODE_ENV: "production" } }))
vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn().mockResolvedValue({ id: "user-1" }) },
    passwordResetToken: { deleteMany: vi.fn(), create: vi.fn() },
    $transaction: vi.fn().mockResolvedValue([]),
  },
}))
vi.mock("@/lib/email/resend", () => ({ isEmailEnabled: vi.fn(), sendEmail: vi.fn() }))
vi.mock("@/lib/email/templates/reset-password", () => ({ ResetPasswordEmail: vi.fn() }))
vi.mock("@/lib/observability/report-error", () => ({ reportError: vi.fn() }))

describe("requestPasswordReset", () => {
  beforeEach(() => {
    vi.mocked(isEmailEnabled).mockReturnValue(true)
    vi.mocked(sendEmail).mockReset()
    vi.mocked(reportError).mockReset()
    vi.mocked(reportError).mockResolvedValue(undefined)
    vi.spyOn(console, "error").mockImplementation(() => {})
  })

  it("wysyła mail z polskim tematem z prawdziwego tłumacza", async () => {
    vi.mocked(sendEmail).mockResolvedValue(undefined as never)

    await requestPasswordReset("jan@example.com")

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "jan@example.com", subject: "Zmiana hasła w DeskGear" }),
    )
  })

  it("gdy sendEmail rzuca, raportuje błąd do Sentry", async () => {
    const failure = new Error("resend down")
    vi.mocked(sendEmail).mockRejectedValue(failure)

    await requestPasswordReset("jan@example.com")

    expect(reportError).toHaveBeenCalledWith(failure, expect.any(Object))
  })

  it("gdy sendEmail rzuca, nie rzuca dalej i zachowuje console.error", async () => {
    const failure = new Error("resend down")
    vi.mocked(sendEmail).mockRejectedValue(failure)

    await expect(requestPasswordReset("jan@example.com")).resolves.toBeUndefined()

    expect(console.error).toHaveBeenCalledWith(expect.any(String), failure)
  })
})
