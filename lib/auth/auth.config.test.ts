import { describe, expect, it } from "vitest"
import { isSafeRedirectPath } from "@/features/auth/utils"
import type { UserRole } from "@/lib/generated/prisma"
import { authConfig } from "./auth.config"

type AuthorizedArgs = Parameters<NonNullable<typeof authConfig.callbacks.authorized>>[0]

// role: null = gość; inaczej zalogowany użytkownik z tą rolą w sesji (JWT).
function authorize(path: string, role: UserRole | null, headers: HeadersInit = {}) {
  const url = new URL(path, "http://localhost")
  const args = {
    auth: role ? { user: { id: "u1", role } } : null,
    request: { nextUrl: url, headers: new Headers(headers) },
  } as unknown as AuthorizedArgs
  return authConfig.callbacks.authorized(args)
}

describe("authConfig.callbacks.authorized", () => {
  it.each([
    ["/account", "/account"],
    ["/account/orders?page=2", "/account/orders?page=2"],
    ["/account/orders/DG-2026-0001", "/account/orders/DG-2026-0001"],
    ["/admin", "/admin"],
    ["/admin/orders?page=2", "/admin/orders?page=2"],
  ])("przekierowuje gościa z %s na logowanie ze względnym callbackUrl", (path, expected) => {
    const response = authorize(path, null) as Response
    const location = new URL(response.headers.get("Location")!)
    expect(location.pathname).toBe("/login")
    const callbackUrl = location.searchParams.get("callbackUrl")
    expect(callbackUrl).toBe(expected)
    expect(isSafeRedirectPath(callbackUrl ?? undefined)).toBe(true)
  })

  it.each(["/account", "/account/orders"])("przepuszcza zalogowanego na %s", (path) => {
    expect(authorize(path, "CUSTOMER")).toBe(true)
  })

  it.each(["/admin", "/admin/orders?page=2"])(
    "odpowiada zalogowanemu bez roli ADMIN na %s globalną stroną not-found ze statusem 404",
    (path) => {
      const response = authorize(path, "CUSTOMER") as Response
      expect(response.status).toBe(404)
      expect(response.headers.get("Location")).toBeNull()
      // Rewrite na ścieżkę bez trasy — Next renderuje globalne app/not-found.tsx, URL w przeglądarce się nie zmienia.
      const rewrite = new URL(response.headers.get("x-middleware-rewrite")!)
      expect(rewrite.pathname).toBe("/404")
    },
  )

  it.each(["/admin", "/admin/orders?page=2"])(
    "przepuszcza admina na %s i przekazuje serwerowi ścieżkę z query w x-admin-path, nadpisując wartość klienta",
    (path) => {
      const response = authorize(path, "ADMIN", {
        "x-admin-path": "https://evil.example/admin",
      }) as Response
      expect(response.status).toBe(200)
      expect(response.headers.get("Location")).toBeNull()
      expect(response.headers.get("x-middleware-next")).toBe("1")
      // NextResponse.next({ request: { headers } }) — Next przekazuje nagłówki żądania przez x-middleware-request-*.
      expect(response.headers.get("x-middleware-request-x-admin-path")).toBe(path)
    },
  )

  it("przepuszcza gościa na ścieżce publicznej", () => {
    expect(authorize("/products", null)).toBe(true)
  })
})

type JwtArgs = Parameters<NonNullable<typeof authConfig.callbacks.jwt>>[0]
type SessionArgs = Parameters<NonNullable<typeof authConfig.callbacks.session>>[0]

describe("authConfig.callbacks.jwt + session", () => {
  it("przenosi id i rolę zalogowanego użytkownika z tokenu na session.user", async () => {
    const token = await authConfig.callbacks.jwt({
      token: { email: "admin@deskgear.pl" },
      user: { id: "u-admin", email: "admin@deskgear.pl", role: "ADMIN" },
    } as unknown as JwtArgs)

    const session = await authConfig.callbacks.session({
      session: { user: { email: "admin@deskgear.pl" }, expires: "2099-01-01T00:00:00.000Z" },
      token,
    } as unknown as SessionArgs)

    expect(session.user).toMatchObject({ id: "u-admin", role: "ADMIN" })
  })
})
