import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NextIntlClientProvider } from "next-intl"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { messages } from "@/i18n/messages"
import type { ActionResult } from "@/lib/actions/action-result"
import { toMoney } from "@/lib/money/types"
import { renderWithIntl } from "@/tests/intl"

import type { WishlistEntry } from "../repositories/wishlist.repository"

// Server Action to granica z bazą i cookies (przetestowana osobno), więc mockowana.
const removeFromWishlistAction = vi.hoisted(() =>
  vi.fn<(input: unknown) => Promise<ActionResult<null>>>(),
)
vi.mock("@/features/wishlist/actions/remove-from-wishlist.action", () => ({
  removeFromWishlistAction,
}))

import { Toaster } from "@/components/ui/sonner"
import { WishlistList } from "./wishlist-list"

const MOUSE: WishlistEntry = {
  productId: "6f1c1c1e-2d0e-4c1f-9d57-0d3a4f6c8a11",
  name: "Mysz Alfa",
  primaryImage: null,
  available: true,
  slug: "mysz-alfa",
  priceFrom: toMoney("249.00"),
}
const KEYBOARD: WishlistEntry = {
  productId: "7a2d2d2f-3e1f-4d20-8e68-1e4b5a7d9b22",
  name: "Klawiatura Beta",
  primaryImage: null,
  available: true,
  slug: "klawiatura-beta",
  priceFrom: toMoney("399.00"),
}

const ERROR_RESULT: ActionResult<null> = {
  status: "error",
  error: { type: "server", message: "errors.unexpected" },
}

// Sonner sprawdza matchMedia przy montowaniu; jsdom go nie ma.
beforeEach(() => {
  removeFromWishlistAction.mockReset()
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
})

// `rerender` z `renderWithIntl` gubi provider, więc `renderList` używa `wrapper`.
function IntlWrapper({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider locale="pl" messages={messages}>
      {children}
    </NextIntlClientProvider>
  )
}

function renderList(entries: WishlistEntry[]) {
  return render(
    <>
      <WishlistList entries={entries} />
      <Toaster />
    </>,
    { wrapper: IntlWrapper },
  )
}

const removeButton = (name: string) =>
  screen.getByRole("button", { name: `Usuń z listy życzeń: ${name}` })

describe("WishlistList", () => {
  it("klik „Usuń” zdejmuje pozycję z widoku, zanim akcja się skończy", async () => {
    removeFromWishlistAction.mockReturnValue(new Promise(() => {}))
    const user = userEvent.setup()
    renderList([MOUSE, KEYBOARD])

    await user.click(removeButton("Mysz Alfa"))

    expect(removeFromWishlistAction).toHaveBeenCalledWith({ productId: MOUSE.productId })
    expect(screen.queryByText("Mysz Alfa")).not.toBeInTheDocument()
    expect(screen.getByText("Klawiatura Beta")).toBeInTheDocument()
  })

  it("przy sukcesie pozycja nie wraca i nie pojawia się toast", async () => {
    removeFromWishlistAction.mockResolvedValue({ status: "success", data: null })
    const user = userEvent.setup()
    renderList([MOUSE, KEYBOARD])

    await user.click(removeButton("Mysz Alfa"))

    expect(screen.queryByText("Mysz Alfa")).not.toBeInTheDocument()
    expect(document.querySelector("[data-sonner-toast]")).toBeNull()
  })

  it("gdy akcja zwróci błąd, pozycja wraca na swoje miejsce i pojawia się toast z komunikatem", async () => {
    let resolve!: (result: ActionResult<null>) => void
    removeFromWishlistAction.mockReturnValue(new Promise((r) => (resolve = r)))
    const user = userEvent.setup()
    renderList([MOUSE, KEYBOARD])

    await user.click(removeButton("Mysz Alfa"))
    expect(screen.queryByText("Mysz Alfa")).not.toBeInTheDocument()

    await act(async () => resolve(ERROR_RESULT))

    const names = screen.getAllByRole("listitem").map((item) => item.textContent)
    expect(names[0]).toContain("Mysz Alfa")
    expect(names[1]).toContain("Klawiatura Beta")
    expect(await screen.findByText("Coś poszło nie tak. Spróbuj ponownie.")).toBeInTheDocument()
  })

  it("gdy żądanie akcji się nie powiedzie, pozycja wraca i pojawia się toast", async () => {
    let reject!: (reason: Error) => void
    removeFromWishlistAction.mockReturnValue(new Promise((_, r) => (reject = r)))
    const user = userEvent.setup()
    renderList([MOUSE, KEYBOARD])

    await user.click(removeButton("Mysz Alfa"))
    expect(screen.queryByText("Mysz Alfa")).not.toBeInTheDocument()

    await act(async () => reject(new Error("network")))

    expect(await screen.findByText("Mysz Alfa")).toBeInTheDocument()
    expect(await screen.findByText("Coś poszło nie tak. Spróbuj ponownie.")).toBeInTheDocument()
  })

  it("po zdjęciu ostatniej pozycji widok pokazuje pusty stan", async () => {
    removeFromWishlistAction.mockResolvedValue({ status: "success", data: null })
    const user = userEvent.setup()
    renderList([MOUSE])

    await user.click(removeButton("Mysz Alfa"))

    expect(screen.getByText("Twoja lista życzeń jest pusta")).toBeInTheDocument()
    expect(screen.queryByRole("list")).not.toBeInTheDocument()
  })

  it("błąd usunięcia ostatniej pozycji przywraca ją zamiast pustego stanu", async () => {
    let resolve!: (result: ActionResult<null>) => void
    removeFromWishlistAction.mockReturnValue(new Promise((r) => (resolve = r)))
    const user = userEvent.setup()
    renderList([MOUSE])

    await user.click(removeButton("Mysz Alfa"))
    expect(screen.getByText("Twoja lista życzeń jest pusta")).toBeInTheDocument()

    await act(async () => resolve(ERROR_RESULT))

    expect(await screen.findByText("Mysz Alfa")).toBeInTheDocument()
    expect(screen.queryByText("Twoja lista życzeń jest pusta")).not.toBeInTheDocument()
  })
  it("produkt usunięty, a potem dodany ponownie wraca po odświeżeniu listy z serwera", async () => {
    removeFromWishlistAction.mockResolvedValue({ status: "success", data: null })
    const user = userEvent.setup()
    const view = renderList([MOUSE, KEYBOARD])

    await user.click(removeButton("Mysz Alfa"))
    expect(screen.queryByText("Mysz Alfa")).not.toBeInTheDocument()

    // Odświeżenie po usunięciu: serwer zwraca listę bez myszy.
    view.rerender(<WishlistList entries={[KEYBOARD]} />)
    // Mysz dodana ponownie (np. w innej karcie) wraca z następnym odświeżeniem.
    view.rerender(<WishlistList entries={[MOUSE, KEYBOARD]} />)

    expect(screen.getByText("Mysz Alfa")).toBeInTheDocument()
  })

  it("w języku en z komunikatem EN pokazuje cenę, etykietę i przycisk usunięcia po angielsku", () => {
    renderWithIntl(<WishlistList entries={[MOUSE]} />, {
      locale: "en",
      messages: {
        products: { list: { priceFrom: "from {price}", imagePlaceholder: "No image" } },
        wishlist: {
          page: {
            listLabel: "Products on your wishlist",
            remove: "Remove",
            removeLabel: "Remove from wishlist: {name}",
          },
        },
      },
    })

    expect(screen.getByRole("list", { name: "Products on your wishlist" })).toBeInTheDocument()
    expect(screen.getByText(/^from /)).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Remove from wishlist: Mysz Alfa" }),
    ).toBeInTheDocument()
  })
})
