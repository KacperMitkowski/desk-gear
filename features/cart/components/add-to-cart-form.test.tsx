import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import "@/lib/validation/zod-error-map"

import type { ActionResult } from "@/lib/actions/action-result"

// Server Action to granica z bazą i cookies (przetestowana osobno), więc mockowana.
const addToCartAction = vi.hoisted(() => vi.fn<(input: unknown) => Promise<ActionResult<null>>>())
vi.mock("@/features/cart/actions/add-to-cart.action", () => ({ addToCartAction }))

import { Toaster } from "@/components/ui/sonner"
import { AddToCartForm } from "./add-to-cart-form"

const VARIANT_ID = "6f1c1c1e-2d0e-4c1f-9d57-0d3a4f6c8a11"

// Sonner sprawdza matchMedia przy montowaniu; jsdom go nie ma.
beforeEach(() => {
  addToCartAction.mockReset()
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

// Nadpisuje domyślne „1”; user.clear przywracałoby je przy pustym polu (FormNumberInput + defaultValues).
async function replaceQuantity(user: ReturnType<typeof userEvent.setup>, typed: string) {
  await user.type(screen.getByLabelText("Ilość"), typed, {
    initialSelectionStart: 0,
    initialSelectionEnd: 1,
  })
}

function renderForm(stock = 5) {
  return render(
    <>
      <AddToCartForm variantId={VARIANT_ID} stock={stock} />
      <Toaster />
    </>,
  )
}

describe("AddToCartForm", () => {
  it("klik „Dodaj do koszyka” dodaje wariant w ilości 1 domyślnie", async () => {
    addToCartAction.mockResolvedValue({ status: "success", data: null })
    const user = userEvent.setup()
    renderForm()

    expect(screen.getByLabelText("Ilość")).toHaveValue(1)
    await user.click(screen.getByRole("button", { name: "Dodaj do koszyka" }))

    expect(addToCartAction).toHaveBeenCalledWith({ variantId: VARIANT_ID, quantity: 1 })
  })

  it("dodaje ilość wpisaną w polu", async () => {
    addToCartAction.mockResolvedValue({ status: "success", data: null })
    const user = userEvent.setup()
    renderForm()

    await replaceQuantity(user, "3")
    await user.click(screen.getByRole("button", { name: "Dodaj do koszyka" }))

    expect(addToCartAction).toHaveBeenCalledWith({ variantId: VARIANT_ID, quantity: 3 })
  })

  it.each([
    ["0", "Wartość musi być co najmniej 1"],
    ["6", "Wartość może wynosić najwyżej 5"],
    ["2.5", "Wymagana jest wartość liczbowa"],
  ])(
    "ilość %j spoza zakresu 1..stan nie wywołuje akcji i pokazuje błąd",
    async (typed, message) => {
      const user = userEvent.setup()
      renderForm(5)

      await replaceQuantity(user, typed)
      await user.click(screen.getByRole("button", { name: "Dodaj do koszyka" }))

      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(addToCartAction).not.toHaveBeenCalled()
    },
  )

  it("przy stanie 0 blokuje pole ilości i przycisk", () => {
    renderForm(0)

    expect(screen.getByLabelText("Ilość")).toBeDisabled()
    expect(screen.getByRole("button", { name: "Dodaj do koszyka" })).toBeDisabled()
  })

  it("po sukcesie pokazuje toast z linkiem do koszyka", async () => {
    addToCartAction.mockResolvedValue({ status: "success", data: null })
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByRole("button", { name: "Dodaj do koszyka" }))

    expect(await screen.findByText("Dodano do koszyka")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Przejdź do koszyka" })).toHaveAttribute(
      "href",
      "/cart",
    )
  })

  it.each([
    [
      "business z parametrami",
      {
        type: "business",
        message: "errors.INSUFFICIENT_STOCK",
        params: { available: 5, requested: 3 },
      },
      "Dostępnych jest tylko 5 szt., w koszyku masz już 3",
    ],
    [
      "business bez parametrów",
      { type: "business", message: "errors.PRODUCT_UNAVAILABLE" },
      "Produkt jest niedostępny",
    ],
    [
      "server",
      { type: "server", message: "errors.unexpected", traceId: "abc-123" },
      "Coś poszło nie tak. Spróbuj ponownie.",
    ],
  ] as const)(
    "po błędzie %s pokazuje toast z przetłumaczonym komunikatem",
    async (_case, error, text) => {
      addToCartAction.mockResolvedValue({ status: "error", error })
      const user = userEvent.setup()
      renderForm()

      await user.click(screen.getByRole("button", { name: "Dodaj do koszyka" }))

      expect(await screen.findByText(text)).toBeInTheDocument()
      expect(screen.queryByText("Dodano do koszyka")).not.toBeInTheDocument()
    },
  )

  it("po błędzie walidacji z serwera pokazuje komunikat przy polu ilości", async () => {
    addToCartAction.mockResolvedValue({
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
    renderForm()

    await user.click(screen.getByRole("button", { name: "Dodaj do koszyka" }))

    expect(await screen.findByText("Wartość musi być co najmniej 1")).toBeInTheDocument()
  })
})
