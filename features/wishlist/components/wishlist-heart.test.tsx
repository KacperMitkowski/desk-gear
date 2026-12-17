import { act, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { ActionResult } from "@/lib/actions/action-result"
import { renderWithIntl } from "@/tests/intl"

// Server Actions to granica z bazą i cookies (przetestowane osobno), więc mockowane.
const addToWishlistAction = vi.hoisted(() =>
  vi.fn<(input: unknown) => Promise<ActionResult<null>>>(),
)
const removeFromWishlistAction = vi.hoisted(() =>
  vi.fn<(input: unknown) => Promise<ActionResult<null>>>(),
)
vi.mock("@/features/wishlist/actions/add-to-wishlist.action", () => ({ addToWishlistAction }))
vi.mock("@/features/wishlist/actions/remove-from-wishlist.action", () => ({
  removeFromWishlistAction,
}))

const navigation = vi.hoisted(() => ({
  pathname: "/products",
  search: "",
  push: vi.fn<(href: string) => void>(),
}))
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(navigation.search),
  useRouter: () => ({ push: navigation.push }),
}))

import { Toaster } from "@/components/ui/sonner"
import { WishlistHeart } from "./wishlist-heart"

const PRODUCT_ID = "6f1c1c1e-2d0e-4c1f-9d57-0d3a4f6c8a11"
const ADD_LABEL = "Dodaj do listy życzeń"
const REMOVE_LABEL = "Usuń z listy życzeń"

// Sonner sprawdza matchMedia przy montowaniu; jsdom go nie ma.
beforeEach(() => {
  addToWishlistAction.mockReset()
  removeFromWishlistAction.mockReset()
  navigation.push.mockReset()
  Object.assign(navigation, { pathname: "/products", search: "" })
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

function renderHeart(inWishlist: boolean, isAuthenticated = true) {
  return renderWithIntl(
    <>
      <WishlistHeart
        productId={PRODUCT_ID}
        initialInWishlist={inWishlist}
        isAuthenticated={isAuthenticated}
      />
      <Toaster />
    </>,
  )
}

describe("WishlistHeart", () => {
  it("puste serce ma etykietę dodania, wypełnione etykietę usunięcia", () => {
    const { unmount } = renderHeart(false)
    expect(screen.getByRole("button", { name: ADD_LABEL })).toBeInTheDocument()
    unmount()

    renderHeart(true)
    expect(screen.getByRole("button", { name: REMOVE_LABEL })).toBeInTheDocument()
  })

  it("klik pustego serca dodaje produkt i zmienia etykietę, zanim akcja się skończy", async () => {
    addToWishlistAction.mockReturnValue(new Promise(() => {}))
    const user = userEvent.setup()
    renderHeart(false)

    await user.click(screen.getByRole("button", { name: ADD_LABEL }))

    expect(addToWishlistAction).toHaveBeenCalledWith({ productId: PRODUCT_ID })
    expect(removeFromWishlistAction).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: REMOVE_LABEL })).toBeInTheDocument()
  })

  it("klik wypełnionego serca usuwa produkt i zmienia etykietę, zanim akcja się skończy", async () => {
    removeFromWishlistAction.mockReturnValue(new Promise(() => {}))
    const user = userEvent.setup()
    renderHeart(true)

    await user.click(screen.getByRole("button", { name: REMOVE_LABEL }))

    expect(removeFromWishlistAction).toHaveBeenCalledWith({ productId: PRODUCT_ID })
    expect(addToWishlistAction).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: ADD_LABEL })).toBeInTheDocument()
  })

  it("przy sukcesie zostawia nowy stan i nie pokazuje toastu", async () => {
    addToWishlistAction.mockResolvedValue({ status: "success", data: null })
    const user = userEvent.setup()
    renderHeart(false)

    await user.click(screen.getByRole("button", { name: ADD_LABEL }))

    expect(screen.getByRole("button", { name: REMOVE_LABEL })).toBeInTheDocument()
    expect(document.querySelector("[data-sonner-toast]")).toBeNull()
  })

  it.each([
    ["puste", false, ADD_LABEL, addToWishlistAction, REMOVE_LABEL],
    ["wypełnione", true, REMOVE_LABEL, removeFromWishlistAction, ADD_LABEL],
  ])(
    "gdy akcja zwraca błąd, %s serce wraca do poprzedniego stanu i pokazuje toast",
    async (_name, initial, labelBefore, action, labelAfterClick) => {
      let resolve!: (result: ActionResult<null>) => void
      action.mockReturnValue(new Promise((r) => (resolve = r)))
      const user = userEvent.setup()
      renderHeart(initial)

      await user.click(screen.getByRole("button", { name: labelBefore }))
      expect(screen.getByRole("button", { name: labelAfterClick })).toBeInTheDocument()

      await act(async () =>
        resolve({
          status: "error",
          error: { type: "server", message: "errors.unexpected" },
        }),
      )

      expect(screen.getByRole("button", { name: labelBefore })).toBeInTheDocument()
      expect(await screen.findByText("Coś poszło nie tak. Spróbuj ponownie.")).toBeInTheDocument()
    },
  )

  it("gdy żądanie akcji się nie powiedzie, serce wraca do poprzedniego stanu i pokazuje toast", async () => {
    addToWishlistAction.mockRejectedValue(new Error("network"))
    const user = userEvent.setup()
    renderHeart(false)

    await user.click(screen.getByRole("button", { name: ADD_LABEL }))

    expect(await screen.findByRole("button", { name: ADD_LABEL })).toBeInTheDocument()
    expect(await screen.findByText("Coś poszło nie tak. Spróbuj ponownie.")).toBeInTheDocument()
  })

  it("błąd niedostępnego produktu pokazuje jego komunikat i zostawia puste serce", async () => {
    addToWishlistAction.mockResolvedValue({
      status: "error",
      error: { type: "business", message: "errors.WISHLIST_PRODUCT_UNAVAILABLE" },
    })
    const user = userEvent.setup()
    renderHeart(false)

    await user.click(screen.getByRole("button", { name: ADD_LABEL }))

    expect(await screen.findByText("Ten produkt jest niedostępny")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: ADD_LABEL })).toBeInTheDocument()
  })

  it("niezalogowany klik przenosi na logowanie z bieżącą ścieżką i parametrami, bez akcji", async () => {
    Object.assign(navigation, { pathname: "/products", search: "category=mice&page=2" })
    const user = userEvent.setup()
    renderHeart(false, false)

    await user.click(screen.getByRole("button", { name: ADD_LABEL }))

    expect(navigation.push).toHaveBeenCalledWith(
      "/login?callbackUrl=%2Fproducts%3Fcategory%3Dmice%26page%3D2",
    )
    expect(addToWishlistAction).not.toHaveBeenCalled()
    expect(removeFromWishlistAction).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: ADD_LABEL })).toBeInTheDocument()
  })

  it("niezalogowany klik na ścieżce bez parametrów przekazuje samą ścieżkę", async () => {
    Object.assign(navigation, { pathname: "/products/mysz-x", search: "" })
    const user = userEvent.setup()
    renderHeart(false, false)

    await user.click(screen.getByRole("button", { name: ADD_LABEL }))

    expect(navigation.push).toHaveBeenCalledWith("/login?callbackUrl=%2Fproducts%2Fmysz-x")
  })

  it("w języku en z komunikatem EN etykieta serca jest po angielsku", () => {
    renderWithIntl(
      <WishlistHeart productId={PRODUCT_ID} initialInWishlist={false} isAuthenticated />,
      { locale: "en", messages: { wishlist: { heart: { add: "Add to wishlist" } } } },
    )

    expect(screen.getByRole("button", { name: "Add to wishlist" })).toBeInTheDocument()
  })
})
