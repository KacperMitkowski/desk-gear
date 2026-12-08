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
  it.each(["/account", "/account/orders"])("odrzuca gościa na %s", (path) => {
    expect(authorize(path, false)).toBe(false)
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

  it.each(["/account", "/account/orders"])(
    "callbackUrl %s przechodzi sprawdzenie bezpiecznego redirectu",
    (path) => {
      expect(isSafeRedirectPath(path)).toBe(true)
    },
  )
})
