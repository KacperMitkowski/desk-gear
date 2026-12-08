import { render, screen } from "@testing-library/react"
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

import { HeaderAuth } from "./header-auth"

describe("HeaderAuth", () => {
  beforeEach(() => Object.assign(location, { pathname: "/", query: "" }))

  it("link logowania niesie ścieżkę i query bieżącej strony", () => {
    Object.assign(location, {
      pathname: "/products",
      query: "category=keyboards&category=mice&page=2",
    })
    render(<HeaderAuth email={null} />)

    const href = screen.getByRole("link").getAttribute("href") ?? ""
    expect(new URL(href, "http://localhost").searchParams.get("callbackUrl")).toBe(
      "/products?category=keyboards&category=mice&page=2",
    )
  })

  it("na stronie logowania nie pokazuje linku", () => {
    location.pathname = "/login"
    render(<HeaderAuth email={null} />)
    expect(screen.queryByRole("link")).toBeNull()
  })

  it("przekazuje rolę zalogowanego do menu użytkownika", () => {
    render(<HeaderAuth email="anna@example.com" role="ADMIN" />)
    expect(screen.getByTestId("user-menu").textContent).toBe("ADMIN")
  })
})
