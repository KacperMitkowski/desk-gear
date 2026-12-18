import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const location = vi.hoisted(() => ({ pathname: "/", query: "" }))
vi.mock("next/navigation", () => ({
  usePathname: () => location.pathname,
  useSearchParams: () => new URLSearchParams(location.query),
}))
// UserMenu ciągnie Server Action (Auth.js + Prisma); tu sprawdzamy link logowania i przekazanie roli.
vi.mock("@/components/layout/user-menu", () => ({
  UserMenu: ({ role }: { role?: string | null }) => <div data-testid="user-menu">{role}</div>,
}))

import { renderWithIntl } from "@/tests/intl"

import { HeaderAuth } from "./header-auth"

describe("HeaderAuth", () => {
  beforeEach(() => Object.assign(location, { pathname: "/", query: "" }))

  it("link logowania niesie ścieżkę i query bieżącej strony", () => {
    Object.assign(location, {
      pathname: "/products",
      query: "category=keyboards&category=mice&page=2",
    })
    renderWithIntl(<HeaderAuth email={null} />)

    const href = screen.getByRole("link").getAttribute("href") ?? ""
    expect(new URL(href, "http://localhost").searchParams.get("callbackUrl")).toBe(
      "/products?category=keyboards&category=mice&page=2",
    )
  })

  it("na stronie logowania nie pokazuje linku", () => {
    location.pathname = "/login"
    renderWithIntl(<HeaderAuth email={null} />)
    expect(screen.queryByRole("link")).toBeNull()
  })

  it("przekazuje rolę zalogowanego do menu użytkownika", () => {
    renderWithIntl(<HeaderAuth email="anna@example.com" role="ADMIN" />)
    expect(screen.getByTestId("user-menu").textContent).toBe("ADMIN")
  })

  it("w języku en z komunikatem EN link logowania jest po angielsku", () => {
    renderWithIntl(<HeaderAuth email={null} />, {
      locale: "en",
      messages: { nav: { login: "Log in" } },
    })

    expect(screen.getByRole("link", { name: "Log in" })).toBeTruthy()
  })
})
