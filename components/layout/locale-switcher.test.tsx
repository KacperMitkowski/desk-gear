import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { AbstractIntlMessages } from "next-intl"
import { beforeEach, describe, expect, it, vi } from "vitest"

const nav = vi.hoisted(() => ({ pathname: "/", refresh: vi.fn() }))
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ refresh: nav.refresh }),
}))

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }))

// Akcja zapisuje ciasteczko przez next/headers: to granica serwera, więc podmieniona.
vi.mock("@/i18n/set-locale.action", () => ({ setLocale: vi.fn() }))

import { toast } from "sonner"

import { messagesEn } from "@/i18n/messages"
import { setLocale } from "@/i18n/set-locale.action"
import { renderWithIntl } from "@/tests/intl"

import { LocaleSwitcher } from "./locale-switcher"

describe("LocaleSwitcher", () => {
  beforeEach(() => {
    nav.pathname = "/"
    nav.refresh.mockReset()
    vi.mocked(toast.error).mockReset()
    vi.mocked(setLocale).mockReset()
    vi.mocked(setLocale).mockResolvedValue(undefined)
  })

  it("w języku pl przycisk nazywa się „Zmień język (obecnie: polski)” i otwiera menu z Polski i English", async () => {
    renderWithIntl(<LocaleSwitcher />)

    await userEvent.click(screen.getByRole("button", { name: "Zmień język (obecnie: polski)" }))

    expect(screen.getByRole("menuitem", { name: "Polski" })).toBeTruthy()
    expect(screen.getByRole("menuitem", { name: "English" })).toBeTruthy()
  })

  it("w języku en z komunikatami EN przycisk nazywa się „Change language (current: English)”", async () => {
    renderWithIntl(<LocaleSwitcher />, {
      locale: "en",
      messages: messagesEn as unknown as AbstractIntlMessages,
    })

    await userEvent.click(
      screen.getByRole("button", { name: "Change language (current: English)" }),
    )

    expect(screen.getByRole("menuitem", { name: "Polski" })).toBeTruthy()
    expect(screen.getByRole("menuitem", { name: "English" })).toBeTruthy()
  })

  it("wybór English zapisuje język en przez akcję i odświeża bieżącą stronę", async () => {
    renderWithIntl(<LocaleSwitcher />)

    await userEvent.click(screen.getByRole("button", { name: "Zmień język (obecnie: polski)" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "English" }))

    await waitFor(() => expect(nav.refresh).toHaveBeenCalledTimes(1))
    expect(setLocale).toHaveBeenCalledWith("en")
  })

  it("nie odświeża strony, dopóki akcja nie zapisała języka", async () => {
    let finish: () => void = () => {}
    vi.mocked(setLocale).mockReturnValue(new Promise<void>((resolve) => (finish = resolve)))
    renderWithIntl(<LocaleSwitcher />)

    await userEvent.click(screen.getByRole("button", { name: "Zmień język (obecnie: polski)" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "English" }))
    await waitFor(() => expect(setLocale).toHaveBeenCalledWith("en"))
    expect(nav.refresh).not.toHaveBeenCalled()

    finish()
    await waitFor(() => expect(nav.refresh).toHaveBeenCalledTimes(1))
  })

  it("po nieudanym zapisie języka pokazuje toast, nie odświeża strony i odblokowuje przycisk", async () => {
    vi.mocked(setLocale).mockRejectedValue(new TypeError("Failed to fetch"))
    renderWithIntl(<LocaleSwitcher />)

    await userEvent.click(screen.getByRole("button", { name: "Zmień język (obecnie: polski)" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "English" }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Coś poszło nie tak. Spróbuj ponownie."),
    )
    expect(nav.refresh).not.toHaveBeenCalled()
    const button = await screen.findByRole("button", { name: "Zmień język (obecnie: polski)" })
    await waitFor(() => expect(button).toHaveProperty("disabled", false))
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

    expect(screen.getByRole("button", { name: "Zmień język (obecnie: polski)" })).toBeTruthy()
  })
})
