import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const nav = vi.hoisted(() => ({ pathname: "/", refresh: vi.fn() }))
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ refresh: nav.refresh }),
}))

// Akcja zapisuje ciasteczko przez next/headers: to granica serwera, więc podmieniona.
vi.mock("@/i18n/set-locale.action", () => ({ setLocale: vi.fn() }))

import { setLocale } from "@/i18n/set-locale.action"
import { renderWithIntl } from "@/tests/intl"

import { LocaleSwitcher } from "./locale-switcher"

describe("LocaleSwitcher", () => {
  beforeEach(() => {
    nav.pathname = "/"
    nav.refresh.mockReset()
    vi.mocked(setLocale).mockReset()
    vi.mocked(setLocale).mockResolvedValue(undefined)
  })

  it.each([
    ["pl", "PL"],
    ["en", "EN"],
  ])(
    "w języku %s przycisk pokazuje kod %s i otwiera menu z Polski i English",
    async (locale, code) => {
      renderWithIntl(<LocaleSwitcher />, { locale })

      await userEvent.click(screen.getByRole("button", { name: code }))

      expect(screen.getByRole("menuitem", { name: "Polski" })).toBeTruthy()
      expect(screen.getByRole("menuitem", { name: "English" })).toBeTruthy()
    },
  )

  it("wybór English zapisuje język en przez akcję i odświeża bieżącą stronę", async () => {
    renderWithIntl(<LocaleSwitcher />)

    await userEvent.click(screen.getByRole("button", { name: "PL" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "English" }))

    await waitFor(() => expect(nav.refresh).toHaveBeenCalledTimes(1))
    expect(setLocale).toHaveBeenCalledWith("en")
  })

  it("nie odświeża strony, dopóki akcja nie zapisała języka", async () => {
    let finish: () => void = () => {}
    vi.mocked(setLocale).mockReturnValue(new Promise<void>((resolve) => (finish = resolve)))
    renderWithIntl(<LocaleSwitcher />)

    await userEvent.click(screen.getByRole("button", { name: "PL" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "English" }))
    await waitFor(() => expect(setLocale).toHaveBeenCalledWith("en"))
    expect(nav.refresh).not.toHaveBeenCalled()

    finish()
    await waitFor(() => expect(nav.refresh).toHaveBeenCalledTimes(1))
  })

  it.each(["/admin", "/admin/products", "/admin/orders/DG-1"])(
    "pod %s nie ma przycisku",
    (pathname) => {
      nav.pathname = pathname

      const { container } = renderWithIntl(<LocaleSwitcher />)

      expect(container.textContent).toBe("")
      expect(screen.queryByRole("button")).toBeNull()
    },
  )

  it.each(["/", "/products", "/administracja"])("pod %s przycisk jest", (pathname) => {
    nav.pathname = pathname

    renderWithIntl(<LocaleSwitcher />)

    expect(screen.getByRole("button", { name: "PL" })).toBeTruthy()
  })
})
