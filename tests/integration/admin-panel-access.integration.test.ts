import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

// Sesja (auth) i nagłówki żądania są mockowane jak w account-order-details: next-auth i next/headers
// nie działają w node-owym Vitest. `notFound()` i `redirect()` są prawdziwe.
type MockSession = { user: { id?: string; role?: "ADMIN" | "CUSTOMER" } } | null
const session = vi.hoisted(() => ({ value: null as MockSession }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => session.value),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

const requestHeaders = vi.hoisted(() => ({ adminPath: undefined as string | undefined }))
vi.mock("next/headers", () => ({
  headers: vi.fn(
    async () =>
      new Headers(
        requestHeaders.adminPath === undefined ? {} : { "x-admin-path": requestHeaders.adminPath },
      ),
  ),
}))

import { notFound } from "next/navigation"

import AdminLayout from "@/app/admin/layout"
import AdminPage from "@/app/admin/page"

async function renderPanel() {
  return renderToStaticMarkup(await AdminLayout({ children: createElement(AdminPage) }))
}

beforeEach(() => {
  session.value = null
  requestHeaders.adminPath = undefined
})

describe("panel administracyjny /admin", () => {
  it("pokazuje adminowi nagłówek „Panel administracyjny” i żadnych liczb", async () => {
    session.value = { user: { id: "admin-id", role: "ADMIN" } }

    const markup = await renderPanel()

    expect(markup).toMatch(/<h1[^>]*>Panel administracyjny<\/h1>/)
    const text = markup.replace(/<[^>]*>/g, " ")
    expect(text).not.toMatch(/\d/)
  })

  it("przekierowuje brak sesji i sesję bez id użytkownika na logowanie z callbackUrl z nagłówka x-admin-path", async () => {
    const requested = "/admin/orders?status=PAID&page=2"
    requestHeaders.adminPath = requested
    const expected = {
      digest: expect.stringContaining(`;/login?callbackUrl=${encodeURIComponent(requested)};`),
    }

    await expect(renderPanel()).rejects.toMatchObject(expected)
    session.value = { user: { role: "ADMIN" } }
    await expect(renderPanel()).rejects.toMatchObject(expected)
  })

  it("bez nagłówka x-admin-path albo z wartością spoza względnych ścieżek /admin wraca po logowaniu na /admin", async () => {
    const expected = {
      digest: expect.stringContaining(`;/login?callbackUrl=${encodeURIComponent("/admin")};`),
    }

    await expect(renderPanel()).rejects.toMatchObject(expected)
    requestHeaders.adminPath = "https://evil.example/admin"
    await expect(renderPanel()).rejects.toMatchObject(expected)
    requestHeaders.adminPath = "//evil.example/admin"
    await expect(renderPanel()).rejects.toMatchObject(expected)
    requestHeaders.adminPath = "/account/orders"
    await expect(renderPanel()).rejects.toMatchObject(expected)
    requestHeaders.adminPath = "/administrator"
    await expect(renderPanel()).rejects.toMatchObject(expected)
    // Przechodzi sprawdzenie prefiksu /admin/, ale odrzuca je isSafeRedirectPath (znak nowej linii po zdekodowaniu).
    requestHeaders.adminPath = "/admin/%0ALocation:https://evil.example"
    await expect(renderPanel()).rejects.toMatchObject(expected)
  })

  it("odpowiada 404 zalogowanemu klientowi bez roli ADMIN", async () => {
    session.value = { user: { id: "customer-id", role: "CUSTOMER" } }
    requestHeaders.adminPath = "/admin"

    await expect(renderPanel()).rejects.toMatchObject({ digest: digestOf(() => notFound()) })
  })
})

function digestOf(call: () => unknown) {
  try {
    call()
  } catch (caught) {
    return (caught as { digest: string }).digest
  }
}

describe("nawigacja panelu", () => {
  it("pokazuje adminowi linki Dashboard, Produkty i Zamówienia obok treści strony", async () => {
    session.value = { user: { id: "admin-id", role: "ADMIN" } }

    const markup = await renderPanel()

    const links = [...markup.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((m) => [
      m[1],
      m[2],
    ])
    expect(links).toEqual([
      ["/admin", "Dashboard"],
      ["/admin/products", "Produkty"],
      ["/admin/orders", "Zamówienia"],
    ])
    expect(markup.indexOf("Dashboard")).toBeLessThan(markup.indexOf("<h1"))
  })
})
