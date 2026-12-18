import { render } from "@react-email/render"
import type { ReactElement } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { isEmailEnabled, sendEmail } from "@/lib/email/resend"
import { ResetPasswordEmail } from "@/lib/email/templates/reset-password"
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
    vi.mocked(ResetPasswordEmail).mockReset()
    vi.mocked(reportError).mockReset()
    vi.mocked(reportError).mockResolvedValue(undefined)
    vi.spyOn(console, "error").mockImplementation(() => {})
  })

  it("wysyła mail z polskim tematem z prawdziwego tłumacza", async () => {
    vi.mocked(sendEmail).mockResolvedValue(undefined as never)

    await requestPasswordReset("jan@example.com", "pl")

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "jan@example.com", subject: "Zmiana hasła w DeskGear" }),
    )
  })

  it("wysyła mail z angielskim tematem dla żądania w „en” (R9.1, R22.2)", async () => {
    vi.mocked(sendEmail).mockResolvedValue(undefined as never)

    await requestPasswordReset("jan@example.com", "en")

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "jan@example.com", subject: "Password change at DeskGear" }),
    )
  })

  it.each([
    [
      "en",
      [
        "Password change",
        "We have received a request to change the password for your DeskGear account.",
        "The link is valid for 60 minutes.",
        "please ignore this message.",
      ],
      "zignoruj",
    ],
    [
      "pl",
      ["Link jest ważny 60 minut.", "Jeśli to nie Ty, zignoruj tę wiadomość."],
      "ignore this message",
    ],
  ] as const)(
    "buduje treść maila dla żądania w „%s” z lang i tekstami w tym języku (R9.2, R9.3)",
    async (locale, sentences, foreignText) => {
      const actual = await vi.importActual<typeof import("@/lib/email/templates/reset-password")>(
        "@/lib/email/templates/reset-password",
      )
      vi.mocked(ResetPasswordEmail).mockImplementation(actual.ResetPasswordEmail)
      vi.mocked(sendEmail).mockResolvedValue(undefined as never)

      await requestPasswordReset("jan@example.com", locale)

      const html = await render(vi.mocked(sendEmail).mock.calls[0]![0].react as ReactElement)
      const text = html.replace(/<[^>]+>/g, "\n").replace(/&nbsp;|\u00a0/g, " ")
      expect(html).toContain(`lang="${locale}"`)
      expect(html).toContain('href="https://shop.test/reset-password?token=')
      for (const sentence of sentences) expect(text).toContain(sentence)
      expect(text).not.toContain(foreignText)
    },
  )

  it("gdy sendEmail rzuca, raportuje błąd do Sentry", async () => {
    const failure = new Error("resend down")
    vi.mocked(sendEmail).mockRejectedValue(failure)

    await requestPasswordReset("jan@example.com", "pl")

    expect(reportError).toHaveBeenCalledWith(failure, expect.any(Object))
  })

  it("gdy sendEmail rzuca, nie rzuca dalej i zachowuje console.error", async () => {
    const failure = new Error("resend down")
    vi.mocked(sendEmail).mockRejectedValue(failure)

    await expect(requestPasswordReset("jan@example.com", "pl")).resolves.toBeUndefined()

    expect(console.error).toHaveBeenCalledWith(expect.any(String), failure)
  })
})
