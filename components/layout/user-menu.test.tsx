import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

// UserMenu ciągnie Server Action (Auth.js + Prisma); tu sprawdzamy tylko pozycje menu.
vi.mock("@/features/auth/actions", () => ({ logoutAction: vi.fn() }))

import { UserMenu } from "./user-menu"

async function openMenu() {
  render(<UserMenu email="anna@example.com" />)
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
})
