import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

// UserMenu ciągnie Server Action (Auth.js + Prisma); tu sprawdzamy tylko pozycje menu.
vi.mock("@/features/auth/actions", () => ({ logoutAction: vi.fn() }))

import type { UserRole } from "@/lib/generated/prisma"
import { renderWithIntl } from "@/tests/intl"

import { UserMenu } from "./user-menu"

async function openMenu(role?: UserRole | null) {
  renderWithIntl(<UserMenu email="anna@example.com" role={role} />)
  await userEvent.click(screen.getByRole("button", { name: "Menu użytkownika" }))
}

describe("UserMenu", () => {
  it("Zamówienia jest aktywnym linkiem do listy zamówień, a Profil pozostaje wyłączony", async () => {
    await openMenu()

    const orders = screen.getByRole("menuitem", { name: "Zamówienia" })
    expect(orders.getAttribute("href")).toBe("/account/orders")
    expect(orders.getAttribute("aria-disabled")).toBeNull()
    expect(screen.getByRole("menuitem", { name: "Profil" }).getAttribute("aria-disabled")).toBe(
      "true",
    )
  })

  it.each<UserRole | null | undefined>(["CUSTOMER", "ADMIN"])(
    "przy roli %s Lista życzeń prowadzi do /account/wishlist bezpośrednio pod Zamówieniami",
    async (role) => {
      await openMenu(role)

      const items = screen.getAllByRole("menuitem")
      const orders = items.findIndex((item) => item.textContent === "Zamówienia")
      const wishlist = screen.getByRole("menuitem", { name: "Lista życzeń" })

      expect(wishlist.getAttribute("href")).toBe("/account/wishlist")
      expect(items.indexOf(wishlist)).toBe(orders + 1)
    },
  )

  it("admin widzi pozycję Panel prowadzącą do /admin", async () => {
    await openMenu("ADMIN")

    expect(screen.getByRole("menuitem", { name: "Panel" }).getAttribute("href")).toBe("/admin")
  })

  it.each<UserRole | null | undefined>(["CUSTOMER", null, undefined])(
    "przy roli %s nie ma pozycji Panel, a pozostałe pozycje zostają",
    async (role) => {
      await openMenu(role)

      expect(screen.queryByRole("menuitem", { name: "Panel" })).toBeNull()
      expect(screen.getByRole("menuitem", { name: "Profil" })).toBeTruthy()
      expect(screen.getByRole("menuitem", { name: "Zamówienia" })).toBeTruthy()
    },
  )

  it("w języku en z komunikatem EN pozycje menu są po angielsku", async () => {
    renderWithIntl(<UserMenu email="anna@example.com" role="ADMIN" />, {
      locale: "en",
      messages: {
        nav: {
          menuLabel: "User menu",
          profile: "Profile",
          orders: "Orders",
          wishlist: "Wishlist",
          dashboard: "Dashboard",
        },
        auth: { account: { signOut: "Sign out" } },
      },
    })
    await userEvent.click(screen.getByRole("button", { name: "User menu" }))

    expect(screen.getByRole("menuitem", { name: "Orders" })).toBeTruthy()
    expect(screen.getByRole("menuitem", { name: "Dashboard" })).toBeTruthy()
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeTruthy()
  })
})
