import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import "@/lib/validation/zod-error-map"

import type { ActionResult } from "@/lib/actions/action-result"

// Server Action to granica z bazą i cookies (przetestowana osobno), więc mockowana.
const updateCartItemAction = vi.hoisted(() =>
  vi.fn<(input: unknown) => Promise<ActionResult<null>>>(),
)
vi.mock("@/features/cart/actions/update-cart-item.action", () => ({ updateCartItemAction }))
const removeFromCartAction = vi.hoisted(() =>
  vi.fn<(input: unknown) => Promise<ActionResult<null>>>(),
)
vi.mock("@/features/cart/actions/remove-from-cart.action", () => ({ removeFromCartAction }))

// next/image i next/link sprowadzamy do prostych elementów DOM (jsdom nie ma routera/optymalizacji obrazów).
vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
    const imgProps = { ...props }
    delete imgProps.fill
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    return <img {...imgProps} />
  },
}))
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children: React.ReactNode }) => (
    <a href={typeof href === "string" ? href : "#"} {...rest}>
      {children}
    </a>
  ),
}))

import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl"

import { Toaster } from "@/components/ui/sonner"
import type { CartItemView } from "@/features/cart/types"
import { messages as plMessages, messagesEn } from "@/i18n/messages"
import { toMoney } from "@/lib/money/types"
import { renderWithIntl } from "@/tests/intl"

import { CartItemRow } from "./cart-item-row"

// Intl dla pl-PL używa U+00A0 w kwotach; normalizujemy do zwykłej spacji.
const money = (text: string) => (content: string) => content.replace(/\s/g, " ") === text

function makeItem(overrides: Partial<CartItemView> = {}): CartItemView {
  return {
    id: ITEM_ID,
    variantId: "variant-1",
    sku: "KB-001",
    productName: "Klawiatura Alfa",
    productSlug: "klawiatura-alfa",
    image: { path: "/products/alfa.jpg", alt: "Klawiatura Alfa z góry" },
    attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "czarny" },
    quantity: 2,
    unitPrice: toMoney("249.00"),
    stock: 10,
    productActive: true,
    available: true,
    lineTotal: toMoney("498.00"),
    ...overrides,
  }
}

const ITEM_ID = "6f1c1c1e-2d0e-4c1f-9d57-0d3a4f6c8a11"

// Sonner sprawdza matchMedia przy montowaniu; jsdom go nie ma.
beforeEach(() => {
  updateCartItemAction.mockReset()
  removeFromCartAction.mockReset()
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

// Provider jako `wrapper`, żeby `rerender` zachował język (wynik `renderWithIntl` gubi provider przy `rerender`).
function IntlWrapper({ children }: { children: React.ReactNode }) {
  return (
    <NextIntlClientProvider locale="pl" messages={plMessages as unknown as AbstractIntlMessages}>
      {children}
    </NextIntlClientProvider>
  )
}

function renderRow(item: CartItemView) {
  return render(
    <>
      <ul>
        <CartItemRow item={item} />
      </ul>
      <Toaster />
    </>,
    { wrapper: IntlWrapper },
  )
}

it("w języku en z komunikatem EN pokazuje etykiety, atrybuty i przycisk usuwania po angielsku", () => {
  renderWithIntl(
    <ul>
      <CartItemRow item={makeItem({ available: false })} />
    </ul>,
    { locale: "en", messages: messagesEn },
  )

  expect(screen.getByText("Layout: TKL · Switch: Brown · Colour: czarny")).toBeInTheDocument()
  expect(screen.getByText("Unavailable")).toBeInTheDocument()
  expect(
    screen.getByRole("button", { name: "Remove from basket: Klawiatura Alfa" }),
  ).toBeInTheDocument()
  expect(
    screen.getByRole("button", { name: "Decrease quantity: Klawiatura Alfa" }),
  ).toBeInTheDocument()
})

const decrease = () => screen.getByRole("button", { name: /Zmniejsz ilość/ })
const increase = () => screen.getByRole("button", { name: /Zwiększ ilość/ })
const quantityInput = () => screen.getByLabelText(/^Ilość/)

// Akcja, której odpowiedź zwracamy ręcznie, żeby zajrzeć w stan „w trakcie”.
function deferredAction() {
  let resolve!: (result: ActionResult<null>) => void
  updateCartItemAction.mockReturnValue(
    new Promise<ActionResult<null>>((r) => {
      resolve = r
    }),
  )
  return resolve
}

describe("CartItemRow", () => {
  it("pokazuje miniaturę, nazwę jako link do PDP, atrybuty, cenę, ilość, wartość pozycji i przycisk Usuń", () => {
    renderRow(makeItem())

    expect(screen.getByRole("img")).toHaveAttribute("src", "/products/alfa.jpg")
    expect(screen.getByRole("img")).toHaveAttribute("alt", "Klawiatura Alfa z góry")
    expect(screen.getByRole("link", { name: "Klawiatura Alfa" })).toHaveAttribute(
      "href",
      "/products/klawiatura-alfa",
    )
    expect(screen.getByText("Układ: TKL · Przełącznik: Brown · Kolor: czarny")).toBeInTheDocument()
    expect(screen.getByText(money("249,00 zł / szt."))).toBeInTheDocument()
    expect(quantityInput()).toHaveValue(2)
    expect(screen.getByText(money("498,00 zł"))).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Usuń/ })).toBeEnabled()
    expect(screen.queryByText("Niedostępny")).not.toBeInTheDocument()
    expect(screen.queryByText(/Dostępne tylko/)).not.toBeInTheDocument()
  })

  it("bez zdjęcia produktu pokazuje placeholder zdjęcia", () => {
    renderRow(makeItem({ image: null }))

    expect(screen.getByRole("img", { name: "Brak zdjęcia" })).toBeInTheDocument()
  })

  it("pozycja niedostępna ma oznaczenie Niedostępny i wyszarzoną wartość pozycji", () => {
    renderRow(makeItem({ available: false, stock: 0 }))

    expect(screen.getByText("Niedostępny")).toBeInTheDocument()
    expect(screen.getByText(money("498,00 zł"))).toHaveClass("text-muted-foreground")
    expect(screen.queryByText(/Dostępne tylko/)).not.toBeInTheDocument()
  })

  it("pozycja z ilością ponad stan (stan > 0) pokazuje, ile sztuk jest dostępnych", () => {
    renderRow(makeItem({ quantity: 5, stock: 3, lineTotal: toMoney("1245.00") }))

    expect(screen.getByText("Dostępne tylko 3 szt.")).toBeInTheDocument()
    expect(screen.queryByText("Niedostępny")).not.toBeInTheDocument()
  })

  describe("zmiana ilości", () => {
    type User = ReturnType<typeof userEvent.setup>

    it("„−” i „+” od razu wywołują akcję z ilością o 1 mniejszą/większą", async () => {
      updateCartItemAction.mockResolvedValue({ status: "success", data: null })
      const user = userEvent.setup()
      renderRow(makeItem({ quantity: 3 }))

      await user.click(decrease())
      expect(updateCartItemAction).toHaveBeenLastCalledWith({ itemId: ITEM_ID, quantity: 2 })

      await user.click(increase())
      expect(updateCartItemAction).toHaveBeenLastCalledWith({ itemId: ITEM_ID, quantity: 4 })
    })

    it("wartość wpisana w pole jest wysyłana na blur", async () => {
      updateCartItemAction.mockResolvedValue({ status: "success", data: null })
      const user = userEvent.setup()
      renderRow(makeItem({ quantity: 2 }))

      await user.clear(quantityInput())
      await user.type(quantityInput(), "7")
      expect(updateCartItemAction).not.toHaveBeenCalled()
      await user.tab()

      expect(updateCartItemAction).toHaveBeenCalledTimes(1)
      expect(updateCartItemAction).toHaveBeenCalledWith({ itemId: ITEM_ID, quantity: 7 })
    })

    it("wartość wpisana w pole jest wysyłana na Enter", async () => {
      updateCartItemAction.mockResolvedValue({ status: "success", data: null })
      const user = userEvent.setup()
      renderRow(makeItem({ quantity: 2 }))

      await user.clear(quantityInput())
      await user.type(quantityInput(), "4{Enter}")

      expect(updateCartItemAction).toHaveBeenCalledWith({ itemId: ITEM_ID, quantity: 4 })
    })

    it("przy ilości 1 blokuje „−”", () => {
      renderRow(makeItem({ quantity: 1, lineTotal: toMoney("249.00") }))

      expect(decrease()).toBeDisabled()
      expect(increase()).toBeEnabled()
    })

    it("przy ilości równej stanowi blokuje „+”", () => {
      renderRow(makeItem({ quantity: 10, stock: 10 }))

      expect(increase()).toBeDisabled()
      expect(decrease()).toBeEnabled()
    })

    it("przy ilości ponad stan blokuje „+”, „−” schodzi do stanu, a wpisanie wartości do stanu działa", async () => {
      updateCartItemAction.mockResolvedValue({ status: "success", data: null })
      const user = userEvent.setup()
      renderRow(makeItem({ quantity: 5, stock: 3 }))

      expect(increase()).toBeDisabled()
      expect(decrease()).toBeEnabled()
      expect(quantityInput()).toBeEnabled()

      await user.click(decrease())
      expect(updateCartItemAction).toHaveBeenLastCalledWith({ itemId: ITEM_ID, quantity: 3 })

      await user.clear(quantityInput())
      await user.type(quantityInput(), "2{Enter}")
      expect(updateCartItemAction).toHaveBeenLastCalledWith({ itemId: ITEM_ID, quantity: 2 })
    })

    it("pozycja niedostępna ma zablokowane „−”, pole i „+”, a „Usuń” działa", () => {
      renderRow(makeItem({ available: false, stock: 0 }))

      expect(decrease()).toBeDisabled()
      expect(increase()).toBeDisabled()
      expect(quantityInput()).toBeDisabled()
      expect(screen.getByRole("button", { name: /Usuń/ })).toBeEnabled()
    })

    it.each([
      ["blur", async (user: User) => user.tab()],
      ["Enter", async (user: User) => user.keyboard("{Enter}")],
    ])("puste pole po %s wraca do poprzedniej ilości bez wywołania akcji", async (_how, commit) => {
      const user = userEvent.setup()
      renderRow(makeItem({ quantity: 3 }))

      await user.clear(quantityInput())
      await commit(user)

      expect(quantityInput()).toHaveValue(3)
      expect(updateCartItemAction).not.toHaveBeenCalled()
    })

    it("w trakcie akcji blokuje „−”, pole, „+” i „Usuń”, a po sukcesie nie pokazuje toastu", async () => {
      const resolve = deferredAction()
      const user = userEvent.setup()
      renderRow(makeItem({ quantity: 3 }))

      await user.click(increase())

      expect(decrease()).toBeDisabled()
      expect(quantityInput()).toBeDisabled()
      expect(increase()).toBeDisabled()
      expect(screen.getByRole("button", { name: /Usuń/ })).toBeDisabled()
      // Bez aktualizacji optymistycznej: do odpowiedzi serwera pole zachowuje starą ilość.
      expect(quantityInput()).toHaveValue(3)

      resolve({ status: "success", data: null })

      await waitFor(() => expect(increase()).toBeEnabled())
      expect(screen.getByRole("button", { name: /Usuń/ })).toBeEnabled()
      expect(screen.queryByRole("status")).not.toBeInTheDocument()
      expect(document.querySelector("[data-sonner-toast]")).toBeNull()
    })

    it.each([
      [
        "business z parametrami",
        {
          type: "business",
          message: "errors.INSUFFICIENT_STOCK",
          params: { available: 5, requested: 9 },
        },
        "Dostępnych jest tylko 5 szt., w koszyku masz już 9",
      ],
      [
        "server",
        { type: "server", message: "errors.unexpected", traceId: "abc-123" },
        "Coś poszło nie tak. Spróbuj ponownie.",
      ],
    ] as const)(
      "po błędzie %s przywraca poprzednią ilość i pokazuje toast z komunikatem",
      async (_case, error, text) => {
        updateCartItemAction.mockResolvedValue({ status: "error", error })
        const user = userEvent.setup()
        renderRow(makeItem({ quantity: 3 }))

        await user.clear(quantityInput())
        await user.type(quantityInput(), "9{Enter}")

        expect(await screen.findByText(text)).toBeInTheDocument()
        expect(quantityInput()).toHaveValue(3)
        expect(quantityInput()).toBeEnabled()
      },
    )

    it("po błędzie walidacji z serwera pokazuje toast z komunikatem pola ilości", async () => {
      updateCartItemAction.mockResolvedValue({
        status: "error",
        error: {
          type: "validation",
          message: "errors.validation.failed",
          fieldErrors: [
            {
              code: "too_small",
              message: JSON.stringify({ code: "too_small", params: { minimum: 1 } }),
              params: { minimum: 1 },
              path: ["quantity"],
            },
          ],
        },
      })
      const user = userEvent.setup()
      renderRow(makeItem({ quantity: 3 }))

      await user.click(decrease())

      expect(await screen.findByText("Wartość musi być co najmniej 1")).toBeInTheDocument()
      expect(quantityInput()).toHaveValue(3)
    })

    it("po odrzuconym żądaniu przywraca poprzednią ilość, pokazuje toast i odblokowuje kontrolki", async () => {
      updateCartItemAction.mockRejectedValue(new Error("network"))
      const user = userEvent.setup()
      renderRow(makeItem({ quantity: 3 }))

      await user.clear(quantityInput())
      await user.type(quantityInput(), "7{Enter}")

      expect(await screen.findByText("Coś poszło nie tak. Spróbuj ponownie.")).toBeInTheDocument()
      expect(quantityInput()).toHaveValue(3)
      expect(quantityInput()).toBeEnabled()
      expect(updateCartItemAction).toHaveBeenCalledTimes(1)
    })

    it("po zmianie ilości z serwera fokus zostaje na klikniętym przycisku", async () => {
      updateCartItemAction.mockResolvedValue({ status: "success", data: null })
      const user = userEvent.setup()
      const { rerender } = renderRow(makeItem({ quantity: 3 }))

      await user.click(increase())
      rerender(
        <>
          <ul>
            <CartItemRow item={makeItem({ quantity: 4 })} />
          </ul>
          <Toaster />
        </>,
      )

      expect(quantityInput()).toHaveValue(4)
      expect(increase()).toHaveFocus()
    })
  })

  describe("usuwanie", () => {
    const remove = () => screen.getByRole("button", { name: /Usuń/ })

    it("„Usuń” od razu wywołuje removeFromCartAction bez potwierdzenia i po sukcesie pokazuje toast", async () => {
      removeFromCartAction.mockResolvedValue({ status: "success", data: null })
      const user = userEvent.setup()
      renderRow(makeItem())

      await user.click(remove())

      expect(removeFromCartAction).toHaveBeenCalledTimes(1)
      expect(removeFromCartAction).toHaveBeenCalledWith({ itemId: ITEM_ID })
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
      expect(await screen.findByText("Usunięto z koszyka")).toBeInTheDocument()
    })

    it("w trakcie usuwania pokazuje stan ładowania i blokuje „−”, pole, „+” i „Usuń”", async () => {
      let resolve!: (result: ActionResult<null>) => void
      removeFromCartAction.mockReturnValue(
        new Promise<ActionResult<null>>((r) => {
          resolve = r
        }),
      )
      const user = userEvent.setup()
      renderRow(makeItem({ quantity: 3 }))

      await user.click(remove())

      expect(remove()).toBeDisabled()
      expect(remove()).toHaveAttribute("aria-busy", "true")
      expect(remove().querySelector("svg.animate-spin")).not.toBeNull()
      expect(decrease()).toBeDisabled()
      expect(quantityInput()).toBeDisabled()
      expect(increase()).toBeDisabled()

      resolve({ status: "success", data: null })

      await waitFor(() => expect(remove()).toBeEnabled())
      expect(remove()).not.toHaveAttribute("aria-busy", "true")
    })

    it("po błędzie pokazuje toast z przetłumaczonym komunikatem i odblokowuje kontrolki", async () => {
      removeFromCartAction.mockResolvedValue({
        status: "error",
        error: { type: "server", message: "errors.unexpected", traceId: "abc-123" },
      })
      const user = userEvent.setup()
      renderRow(makeItem({ quantity: 3 }))

      await user.click(remove())

      expect(await screen.findByText("Coś poszło nie tak. Spróbuj ponownie.")).toBeInTheDocument()
      expect(screen.queryByText("Usunięto z koszyka")).not.toBeInTheDocument()
      expect(remove()).toBeEnabled()
      expect(increase()).toBeEnabled()
      expect(quantityInput()).toBeEnabled()
    })

    it("po odrzuconym żądaniu pokazuje toast i odblokowuje kontrolki", async () => {
      removeFromCartAction.mockRejectedValue(new Error("network"))
      const user = userEvent.setup()
      renderRow(makeItem({ quantity: 3 }))

      await user.click(remove())

      expect(await screen.findByText("Coś poszło nie tak. Spróbuj ponownie.")).toBeInTheDocument()
      expect(remove()).toBeEnabled()
      expect(removeFromCartAction).toHaveBeenCalledTimes(1)
    })

    it("„Usuń” działa także przy pozycji niedostępnej", async () => {
      removeFromCartAction.mockResolvedValue({ status: "success", data: null })
      const user = userEvent.setup()
      renderRow(makeItem({ available: false, stock: 0 }))

      expect(remove()).toBeEnabled()
      await user.click(remove())

      expect(removeFromCartAction).toHaveBeenCalledWith({ itemId: ITEM_ID })
    })

    it("w trakcie zmiany ilości „Usuń” jest zablokowany i nie wywołuje akcji", async () => {
      deferredAction()
      const user = userEvent.setup()
      renderRow(makeItem({ quantity: 3 }))

      await user.click(increase())
      await user.click(remove())

      expect(removeFromCartAction).not.toHaveBeenCalled()
    })
  })
})
