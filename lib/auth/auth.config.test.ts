import { describe, expect, it } from "vitest"
import { isSafeRedirectPath } from "@/features/auth/utils"
import { authConfig } from "./auth.config"

type AuthorizedArgs = Parameters<NonNullable<typeof authConfig.callbacks.authorized>>[0]

function authorize(path: string, loggedIn: boolean) {
  const args = {
    auth: loggedIn ? { user: { id: "u1" } } : null,
    request: { nextUrl: new URL(path, "http://localhost") },
  } as unknown as AuthorizedArgs
  return authConfig.callbacks.authorized(args)
}

describe("authConfig.callbacks.authorized", () => {
  it.each([
    ["/account", "/account"],
    ["/account/orders?page=2", "/account/orders?page=2"],
    ["/account/orders/DG-2026-0001", "/account/orders/DG-2026-0001"],
  ])("przekierowuje gościa z %s na logowanie ze względnym callbackUrl", (path, expected) => {
    const response = authorize(path, false) as Response
    const location = new URL(response.headers.get("Location")!)
    expect(location.pathname).toBe("/login")
    const callbackUrl = location.searchParams.get("callbackUrl")
    expect(callbackUrl).toBe(expected)
    expect(isSafeRedirectPath(callbackUrl ?? undefined)).toBe(true)
  })

  it.each(["/account", "/account/orders"])("przepuszcza zalogowanego na %s", (path) => {
    expect(authorize(path, true)).toBe(true)
  })

  it("chroni /admin: gość odrzucony, zalogowany przepuszczony", () => {
    expect(authorize("/admin", false)).toBe(false)
    expect(authorize("/admin", true)).toBe(true)
  })

  it("przepuszcza gościa na ścieżce publicznej", () => {
    expect(authorize("/products", false)).toBe(true)
  })
})
