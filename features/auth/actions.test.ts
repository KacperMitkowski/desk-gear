import { cookies } from "next/headers"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { getUserIdByEmail } from "@/features/auth/services/get-user-id-by-email.service"
import { mergeGuestIntoUser } from "@/features/cart/services/cart.service"
import { signIn } from "@/lib/auth/auth"
import { clearGuestCartCookie } from "@/lib/cart/guest-cookie"
import { reportError } from "@/lib/observability/report-error"

import { loginAction } from "./actions"

vi.mock("next-auth", () => ({ AuthError: class AuthError extends Error {} }))
vi.mock("next/headers", () => ({ cookies: vi.fn() }))
vi.mock("@/lib/auth/auth", () => ({ signIn: vi.fn(), signOut: vi.fn() }))
vi.mock("@/lib/observability/report-error", () => ({ reportError: vi.fn() }))
vi.mock("@/lib/cart/guest-cookie", () => ({
  GUEST_CART_COOKIE: "__dg_guest_cart",
  clearGuestCartCookie: vi.fn(),
}))
vi.mock("@/features/cart/services/cart.service", () => ({ mergeGuestIntoUser: vi.fn() }))
vi.mock("@/features/auth/services/get-user-id-by-email.service", () => ({
  getUserIdByEmail: vi.fn(),
}))
vi.mock("@/features/auth/services/register.service", () => ({ registerUser: vi.fn() }))
vi.mock("@/features/auth/services/request-password-reset.service", () => ({
  requestPasswordReset: vi.fn(),
}))
vi.mock("@/features/auth/services/reset-password.service", () => ({ resetPassword: vi.fn() }))

const credentials = { email: "jan@example.com", password: "Haslo1234!" }

function withGuestCookie(token: string | undefined) {
  vi.mocked(cookies).mockResolvedValue({
    get: () => (token ? { name: "__dg_guest_cart", value: token } : undefined),
  } as never)
}

describe("loginAction: scalanie koszyka gościa", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, "error").mockImplementation(() => {})
    vi.mocked(signIn).mockResolvedValue(undefined as never)
    vi.mocked(getUserIdByEmail).mockResolvedValue("u1")
  })

  it("gdy scalenie koszyka gościa rzuca, raportuje błąd do Sentry, loguje go i kończy logowanie sukcesem", async () => {
    withGuestCookie("guest-token")
    const failure = new Error("merge failed")
    vi.mocked(mergeGuestIntoUser).mockRejectedValue(failure)

    const result = await loginAction(credentials)

    expect(reportError).toHaveBeenCalledTimes(1)
    expect(vi.mocked(reportError).mock.calls[0]![0]).toBe(failure)
    expect(console.error).toHaveBeenCalledWith(
      "[cart-merge] Nie udało się scalić koszyka gościa",
      failure,
    )
    expect(result).toStrictEqual({ status: "success", data: { redirectTo: "/" } })
    expect(clearGuestCartCookie).not.toHaveBeenCalled()
  })

  it("po udanym scaleniu nic nie raportuje", async () => {
    withGuestCookie("guest-token")
    vi.mocked(mergeGuestIntoUser).mockResolvedValue(undefined as never)

    const result = await loginAction(credentials)

    expect(reportError).not.toHaveBeenCalled()
    expect(result.status).toBe("success")
  })
})
