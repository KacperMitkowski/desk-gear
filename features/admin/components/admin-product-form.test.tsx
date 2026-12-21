import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import "@/lib/validation/zod-error-map"

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  createProductAction: vi.fn(),
  updateProductAction: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  findLeafCategories: vi.fn(),
  startUpload: vi.fn(),
  useUploadThing: vi.fn(),
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock("@/features/admin/actions/create-product.action", () => ({
  createProductAction: mocks.createProductAction,
}))
vi.mock("@/features/admin/actions/update-product.action", () => ({
  updateProductAction: mocks.updateProductAction,
}))
vi.mock("sonner", () => ({ toast: { success: mocks.toastSuccess, error: mocks.toastError } }))
// Usuwanie plików z UploadThing (UTApi, sieć) nie należy do formularza; serwis strony go importuje.
vi.mock("@/lib/uploadthing/delete-files", () => ({ deleteUploadThingFiles: vi.fn() }))
// Wgrywanie do UploadThing opuszcza proces testu (sieć), więc hook jest granicą, którą zastępujemy.
vi.mock("@/lib/uploadthing/client", () => ({ useUploadThing: mocks.useUploadThing }))
// Repozytorium to granica z bazą; serwis, strona i formularz działają naprawdę.
vi.mock("@/features/products/repositories/product.repository", () => ({
  findLeafCategories: mocks.findLeafCategories,
}))

import AdminProductNewPage from "@/app/admin/products/new/page"
import { toMoney } from "@/lib/money/types"
import type {
  AdminProductDetail,
  LeafCategory,
} from "@/features/products/repositories/product.repository"
import { renderWithIntl } from "@/tests/intl"

import { AdminProductForm } from "./admin-product-form"

const PERIPHERALS = { id: "0a1b2c3d-0000-4000-8000-0000000000a1", name: "Peryferia" }
const DISPLAYS = { id: "0a1b2c3d-0000-4000-8000-0000000000a2", name: "Wyświetlacze" }
const KEYBOARDS_ID = "0a1b2c3d-0000-4000-8000-000000000001"
const CATEGORIES: LeafCategory[] = [
  { id: KEYBOARDS_ID, name: "Klawiatury", slug: "keyboards", parent: PERIPHERALS },
  {
    id: "0a1b2c3d-0000-4000-8000-000000000002",
    name: "Monitory",
    slug: "monitors",
    parent: DISPLAYS,
  },
  {
    id: "0a1b2c3d-0000-4000-8000-000000000003",
    name: "Myszki",
    slug: "mice",
    parent: PERIPHERALS,
  },
]
const DESCRIPTION = "Opis klawiatury testowej do zapisu."

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset())
  mocks.useUploadThing.mockReturnValue({ startUpload: mocks.startUpload, isUploading: false })
})

// Etykiety pól wymaganych niosą gwiazdkę, więc szukamy po początku nazwy.
const field = (label: string) => screen.getByLabelText(new RegExp(`^${label}`))
const combobox = (label: string) => screen.getByRole("combobox", { name: new RegExp(`^${label}`) })

async function choose(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await user.click(combobox(label))
  await user.click(await screen.findByRole("option", { name: option }))
}

async function fillValidKeyboard(user: ReturnType<typeof userEvent.setup>) {
  await user.type(field("Nazwa"), "Klawiatura Testowa")
  await choose(user, "Kategoria", "Klawiatury")
  await user.type(field("Opis"), DESCRIPTION)
  await user.type(field("SKU"), "KB-1")
  await user.type(field("Cena brutto"), "99,99")
  await user.type(field("Stan magazynowy"), "5")
  await choose(user, "Układ", "TKL")
  await choose(user, "Przełącznik", "Brown")
  await user.type(field("Kolor"), "Czarny")
}

describe("AdminProductForm: układ formularza", () => {
  it("pokazuje pola w kolejności nazwa, slug, kategoria, marka, opis, Aktywny, z zaznaczonym Aktywny i jednym pustym wariantem, a „Dodaj wariant” dodaje następny", async () => {
    const user = userEvent.setup()
    renderWithIntl(<AdminProductForm categories={CATEGORIES} />)

    const inOrder = [
      field("Nazwa"),
      field("Slug"),
      combobox("Kategoria"),
      field("Marka"),
      field("Opis"),
      screen.getByRole("checkbox", { name: "Aktywny" }),
    ]
    inOrder.slice(1).forEach((element, index) => {
      expect(
        inOrder[index]!.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })
    expect(screen.getByRole("checkbox", { name: "Aktywny" })).toBeChecked()
    expect(screen.getAllByLabelText(/^SKU/)).toHaveLength(1)
    expect(field("SKU")).toHaveValue("")
    expect(field("Cena brutto")).toHaveValue("")
    expect(field("Stan magazynowy")).toHaveValue(null)

    await user.click(screen.getByRole("button", { name: "Dodaj wariant" }))

    expect(screen.getAllByLabelText(/^SKU/)).toHaveLength(2)
  })

  it("przy tworzeniu pokazuje sekcję zdjęć z pustą siatką, bez miniatur i bez etykiety „Główne”", () => {
    renderWithIntl(<AdminProductForm categories={CATEGORIES} />)

    expect(screen.getByRole("heading", { name: "Zdjęcia" })).toBeInTheDocument()
    const grid = screen.getByRole("list", { name: "Zdjęcia" })
    expect(within(grid).queryAllByRole("listitem")).toHaveLength(0)
    expect(screen.queryByRole("img")).not.toBeInTheDocument()
    expect(screen.queryByText("Główne")).not.toBeInTheDocument()
  })

  it("grupuje kategorie-liście pod kategorią nadrzędną", async () => {
    const user = userEvent.setup()
    renderWithIntl(<AdminProductForm categories={CATEGORIES} />)

    await user.click(combobox("Kategoria"))

    const peripherals = await screen.findByRole("group", { name: "Peryferia" })
    expect(
      within(peripherals)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Klawiatury", "Myszki"])
    const displays = screen.getByRole("group", { name: "Wyświetlacze" })
    expect(
      within(displays)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Monitory"])
  })
})

describe("AdminProductForm: slug", () => {
  it("podąża za nazwą, dopóki admin nie wpisze czegoś w pole slug, i potem już nie", async () => {
    const user = userEvent.setup()
    renderWithIntl(<AdminProductForm categories={CATEGORIES} />)

    await user.type(field("Nazwa"), "Klawiatura Żółta")
    expect(field("Slug")).toHaveValue("klawiatura-zolta")

    await user.type(field("Slug"), "-moj")
    await user.type(field("Nazwa"), " Nowa")

    expect(field("Slug")).toHaveValue("klawiatura-zolta-moj")
  })
})

describe("AdminProductForm: warianty", () => {
  it("pokazuje cenę z przyrostkiem „zł” i atrybuty wybranej kategorii: enumy jako selecty z wartościami, wolne jako pola tekstowe", async () => {
    const user = userEvent.setup()
    renderWithIntl(<AdminProductForm categories={CATEGORIES} />)

    expect(screen.getByText("zł")).toBeInTheDocument()

    await choose(user, "Kategoria", "Klawiatury")
    await user.click(combobox("Układ"))
    const layouts = (await screen.findAllByRole("option")).map((o) => o.textContent)
    await user.keyboard("{Escape}")
    expect(layouts).toEqual(["60", "65", "75", "TKL", "Full"])
    expect(combobox("Przełącznik")).toBeInTheDocument()
    expect(field("Kolor").tagName).toBe("INPUT")

    await choose(user, "Kategoria", "Monitory")
    expect(combobox("Odświeżanie")).toBeInTheDocument()
    expect(combobox("Matryca")).toBeInTheDocument()
    expect(field("Przekątna").tagName).toBe("INPUT")
    expect(screen.queryByLabelText(/^Kolor/)).not.toBeInTheDocument()
  })

  it("niezapisany wariant ma przycisk usuwania, który usuwa go z formularza", async () => {
    const user = userEvent.setup()
    renderWithIntl(<AdminProductForm categories={CATEGORIES} />)
    await user.type(field("SKU"), "PIERWSZY")
    await user.click(screen.getByRole("button", { name: "Dodaj wariant" }))

    await user.click(screen.getByRole("button", { name: "Usuń wariant 1" }))

    expect(screen.getAllByLabelText(/^SKU/)).toHaveLength(1)
    expect(field("SKU")).toHaveValue("")
  })
})

describe("AdminProductForm: zmiana kategorii", () => {
  // Typ kategorii wynika ze sluga liścia, więc drugi liść tego samego typu to kategoria o tym samym slugu.
  const MECHANICAL = {
    id: "0a1b2c3d-0000-4000-8000-000000000004",
    name: "Klawiatury mechaniczne",
    slug: "keyboards",
    parent: PERIPHERALS,
  }

  it("zmiana na kategorię innego typu zastępuje atrybuty każdego wariantu pustymi polami nowego typu", async () => {
    const user = userEvent.setup()
    renderWithIntl(<AdminProductForm categories={CATEGORIES} />)
    await choose(user, "Kategoria", "Klawiatury")
    await user.click(screen.getByRole("button", { name: "Dodaj wariant" }))
    for (const input of screen.getAllByLabelText(/^Kolor/)) await user.type(input, "Czarny")

    await choose(user, "Kategoria", "Monitory")

    expect(screen.queryByLabelText(/^Kolor/)).not.toBeInTheDocument()
    expect(
      screen.getAllByLabelText(/^Przekątna/).map((i) => (i as HTMLInputElement).value),
    ).toEqual(["", ""])

    await choose(user, "Kategoria", "Klawiatury")

    expect(screen.getAllByLabelText(/^Kolor/).map((i) => (i as HTMLInputElement).value)).toEqual([
      "",
      "",
    ])
  })

  it("zmiana na inny liść tego samego typu zachowuje wpisane atrybuty każdego wariantu", async () => {
    const user = userEvent.setup()
    renderWithIntl(<AdminProductForm categories={[...CATEGORIES, MECHANICAL]} />)
    await choose(user, "Kategoria", "Klawiatury")
    await user.click(screen.getByRole("button", { name: "Dodaj wariant" }))
    const colors = ["Czarny", "Biały"]
    const inputs = screen.getAllByLabelText(/^Kolor/)
    for (const [i, input] of inputs.entries()) await user.type(input, colors[i]!)

    await choose(user, "Kategoria", "Klawiatury mechaniczne")

    expect(screen.getAllByLabelText(/^Kolor/).map((i) => (i as HTMLInputElement).value)).toEqual(
      colors,
    )
  })
})

describe("AdminProductForm: zapis", () => {
  it("udany zapis woła akcję z wartościami formularza, pokazuje „Produkt utworzony” i przechodzi na edycję zwróconego id", async () => {
    const user = userEvent.setup()
    mocks.createProductAction.mockResolvedValue({ status: "success", data: { id: "new-id" } })
    renderWithIntl(<AdminProductForm categories={CATEGORIES} />)

    await fillValidKeyboard(user)
    await user.click(screen.getByRole("button", { name: "Zapisz produkt" }))

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/admin/products/new-id"))
    expect(mocks.createProductAction).toHaveBeenCalledExactlyOnceWith({
      name: "Klawiatura Testowa",
      slug: "klawiatura-testowa",
      categoryId: KEYBOARDS_ID,
      brand: "",
      description: DESCRIPTION,
      isActive: true,
      images: [],
      variants: [
        {
          sku: "KB-1",
          price: "99,99",
          stock: 5,
          attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" },
        },
      ],
    })
    expect(mocks.toastSuccess).toHaveBeenCalledExactlyOnceWith("Produkt utworzony")
  })

  it("nieudany zapis pokazuje toast błędu z traceId w opisie i zostaje na formularzu", async () => {
    const user = userEvent.setup()
    mocks.createProductAction.mockResolvedValue({
      status: "error",
      error: { type: "server", message: "errors.unexpected", traceId: "trace-123" },
    })
    renderWithIntl(<AdminProductForm categories={CATEGORIES} />)

    await fillValidKeyboard(user)
    await user.click(screen.getByRole("button", { name: "Zapisz produkt" }))

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledExactlyOnceWith(
        "Coś poszło nie tak. Spróbuj ponownie.",
        { description: "ID błędu: trace-123" },
      ),
    )
    expect(mocks.push).not.toHaveBeenCalled()
    expect(mocks.toastSuccess).not.toHaveBeenCalled()
    expect(field("Nazwa")).toHaveValue("Klawiatura Testowa")
  })

  it("zajęty slug z serwera pokazuje się przy polu slug, bez toastu", async () => {
    const user = userEvent.setup()
    mocks.createProductAction.mockResolvedValue({
      status: "error",
      error: {
        type: "business",
        message: "errors.PRODUCT_SLUG_TAKEN",
        fieldErrors: [
          { code: "PRODUCT_SLUG_TAKEN", message: "PRODUCT_SLUG_TAKEN", params: {}, path: ["slug"] },
        ],
      },
    })
    renderWithIntl(<AdminProductForm categories={CATEGORIES} />)

    await fillValidKeyboard(user)
    await user.click(screen.getByRole("button", { name: "Zapisz produkt" }))

    expect(await screen.findByText("Ten slug jest już zajęty")).toBeInTheDocument()
    expect(field("Slug")).toHaveAttribute("aria-invalid", "true")
    expect(mocks.toastError).not.toHaveBeenCalled()
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it("zajęty SKU z serwera pokazuje się przy polu SKU drugiego wariantu, a nie pierwszego", async () => {
    const user = userEvent.setup()
    mocks.createProductAction.mockResolvedValue({
      status: "error",
      error: {
        type: "business",
        message: "errors.VARIANT_SKU_TAKEN",
        fieldErrors: [
          {
            code: "VARIANT_SKU_TAKEN",
            message: "VARIANT_SKU_TAKEN",
            params: {},
            path: ["variants", 1, "sku"],
          },
        ],
      },
    })
    renderWithIntl(<AdminProductForm categories={CATEGORIES} />)

    await fillValidKeyboard(user)
    await user.click(screen.getByRole("button", { name: "Dodaj wariant" }))
    const [, secondSku] = screen.getAllByLabelText(/^SKU/)
    await user.type(secondSku!, "KB-2")
    await user.type(screen.getAllByLabelText(/^Cena brutto/)[1]!, "109,00")
    await user.type(screen.getAllByLabelText(/^Stan magazynowy/)[1]!, "3")
    await user.click(screen.getAllByRole("combobox", { name: /^Układ/ })[1]!)
    await user.click(await screen.findByRole("option", { name: "TKL" }))
    await user.click(screen.getAllByRole("combobox", { name: /^Przełącznik/ })[1]!)
    await user.click(await screen.findByRole("option", { name: "Brown" }))
    await user.type(screen.getAllByLabelText(/^Kolor/)[1]!, "Biały")
    await user.click(screen.getByRole("button", { name: "Zapisz produkt" }))

    const message = await screen.findByText("Ten SKU jest już zajęty")
    const [firstSku, secondSkuAfter] = screen.getAllByLabelText(/^SKU/)
    expect(screen.getAllByText("Ten SKU jest już zajęty")).toHaveLength(1)
    expect(secondSkuAfter).toHaveAttribute("aria-invalid", "true")
    expect(secondSkuAfter!.getAttribute("aria-describedby")).toContain(message.id)
    expect(firstSku).not.toHaveAttribute("aria-invalid", "true")
    expect(mocks.toastError).not.toHaveBeenCalled()
    expect(mocks.push).not.toHaveBeenCalled()
  }, 20000)

  it("błąd biznesowy bez pola pokazuje się jako toast, a nie przy żadnym polu", async () => {
    const user = userEvent.setup()
    mocks.createProductAction.mockResolvedValue({
      status: "error",
      error: { type: "business", message: "errors.PRODUCT_UNAVAILABLE" },
    })
    renderWithIntl(<AdminProductForm categories={CATEGORIES} />)

    await fillValidKeyboard(user)
    await user.click(screen.getByRole("button", { name: "Zapisz produkt" }))

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledExactlyOnceWith("Produkt jest niedostępny"),
    )
    expect(
      screen.queryByText("Produkt jest niedostępny", { selector: "p" }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryAllByRole("textbox").filter((el) => el.getAttribute("aria-invalid") === "true"),
    ).toHaveLength(0)
    expect(mocks.push).not.toHaveBeenCalled()
  })
})

describe("AdminProductNewPage", () => {
  it("pokazuje link „Wróć do produktów” do adresu listy z parametru back", async () => {
    mocks.findLeafCategories.mockResolvedValue(CATEGORIES)

    renderWithIntl(
      await AdminProductNewPage({
        searchParams: Promise.resolve({ back: "/admin/products?status=active&page=2" }),
      }),
    )

    expect(screen.getByRole("link", { name: "Wróć do produktów" })).toHaveAttribute(
      "href",
      "/admin/products?status=active&page=2",
    )
  })
})

describe("AdminProductForm: edycja", () => {
  const PRODUCT_ID = "0a1b2c3d-0000-4000-8000-0000000000b1"
  const VARIANT_1 = "0a1b2c3d-0000-4000-8000-0000000000c1"
  const VARIANT_2 = "0a1b2c3d-0000-4000-8000-0000000000c2"
  const IMAGES = [
    { id: "0a1b2c3d-0000-4000-8000-0000000000d3", path: "/images/products/trzeci.jpg" },
    { id: "0a1b2c3d-0000-4000-8000-0000000000d1", path: "/images/products/pierwszy.jpg" },
    { id: "0a1b2c3d-0000-4000-8000-0000000000d2", path: "/images/products/drugi.jpg" },
  ]
  const PRODUCT: AdminProductDetail = {
    id: PRODUCT_ID,
    slug: "klawiatura-edycja",
    name: "Klawiatura Edycja",
    brand: null,
    description: DESCRIPTION,
    isActive: false,
    category: { id: KEYBOARDS_ID, name: "Klawiatury" },
    images: IMAGES,
    variants: [
      {
        id: VARIANT_1,
        sku: "KB-1",
        price: toMoney("99.99"),
        stock: 5,
        attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" },
      },
      {
        id: VARIANT_2,
        sku: "KB-2",
        price: toMoney("120.00"),
        stock: 0,
        attributes: { categoryType: "keyboard", layout: "75", switch: "Red", color: "Biały" },
      },
    ],
  }
  const SAVED_VALUES = {
    name: "Klawiatura Edycja",
    slug: "klawiatura-edycja",
    categoryId: KEYBOARDS_ID,
    brand: "",
    description: DESCRIPTION,
    isActive: false,
    images: IMAGES.map((i) => i.id),
    variants: [
      {
        id: VARIANT_1,
        sku: "KB-1",
        price: "99,99",
        stock: 5,
        attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" },
      },
      {
        id: VARIANT_2,
        sku: "KB-2",
        price: "120,00",
        stock: 0,
        attributes: { categoryType: "keyboard", layout: "75", switch: "Red", color: "Biały" },
      },
    ],
  }
  const prices = () =>
    screen.getAllByLabelText(/^Cena brutto/).map((i) => (i as HTMLInputElement).value)

  it("pokazuje zapisane wartości, cenę z przecinkiem, a slug nie podąża za nazwą", async () => {
    const user = userEvent.setup()
    renderWithIntl(<AdminProductForm categories={CATEGORIES} product={PRODUCT} />)

    expect(field("Nazwa")).toHaveValue("Klawiatura Edycja")
    expect(field("Slug")).toHaveValue("klawiatura-edycja")
    expect(combobox("Kategoria")).toHaveTextContent("Klawiatury")
    expect(field("Marka")).toHaveValue("")
    expect(field("Opis")).toHaveValue(DESCRIPTION)
    expect(screen.getByRole("checkbox", { name: "Aktywny" })).not.toBeChecked()
    expect(screen.getAllByLabelText(/^SKU/).map((i) => (i as HTMLInputElement).value)).toEqual([
      "KB-1",
      "KB-2",
    ])
    expect(prices()).toEqual(["99,99", "120,00"])
    expect(screen.getAllByLabelText(/^Stan magazynowy/)[0]).toHaveValue(5)
    expect(screen.getAllByLabelText(/^Kolor/)[1]).toHaveValue("Biały")

    await user.type(field("Nazwa"), " Nowa")

    expect(field("Slug")).toHaveValue("klawiatura-edycja")
  })

  it("pokazuje obrazki produktu jako siatkę miniatur w kolejności zapisu, a etykietę „Główne” ma tylko pierwszy", () => {
    renderWithIntl(<AdminProductForm categories={CATEGORIES} product={PRODUCT} />)

    const items = within(screen.getByRole("list", { name: "Zdjęcia" })).getAllByRole("listitem")
    const thumbnail = (item: HTMLElement) => within(item).getByRole("img")
    expect(items.map((item) => thumbnail(item).getAttribute("alt"))).toEqual([
      "Zdjęcie 1 z 3",
      "Zdjęcie 2 z 3",
      "Zdjęcie 3 z 3",
    ])
    expect(items.map((item) => decodeURIComponent(thumbnail(item).getAttribute("src")!))).toEqual([
      expect.stringContaining("trzeci.jpg"),
      expect.stringContaining("pierwszy.jpg"),
      expect.stringContaining("drugi.jpg"),
    ])
    expect(screen.getAllByText("Główne")).toHaveLength(1)
    expect(within(items[0]!).getByText("Główne")).toBeInTheDocument()
  })

  describe("zdjęcia: przesuwanie i usuwanie", () => {
    const gridItems = () =>
      within(screen.getByRole("list", { name: "Zdjęcia" })).queryAllByRole("listitem")
    const fileNames = () =>
      gridItems().map((item) => {
        const src = decodeURIComponent(within(item).getByRole("img").getAttribute("src")!)
        return /([a-z]+)\.jpg/.exec(src)![1]
      })
    const imageButton = (action: string, n: number, total = 3) =>
      screen.getByRole("button", { name: `${action}, zdjęcie ${n} z ${total}` })

    it("każda miniatura ma przyciski „Przesuń w lewo”, „Przesuń w prawo” i „Usuń” z nazwą wskazującą zdjęcie", () => {
      renderWithIntl(<AdminProductForm categories={CATEGORIES} product={PRODUCT} />)

      for (const n of [1, 2, 3]) {
        const item = gridItems()[n - 1]!
        expect(within(item).getAllByRole("button")).toHaveLength(3)
        expect(imageButton("Przesuń w lewo", n)).toBeInTheDocument()
        expect(imageButton("Przesuń w prawo", n)).toBeInTheDocument()
        expect(imageButton("Usuń", n)).toBeInTheDocument()
      }
    })

    it("„Przesuń w prawo” zamienia zdjęcie z następnym, a „Główne” zostaje na pierwszej miniaturze", async () => {
      const user = userEvent.setup()
      renderWithIntl(<AdminProductForm categories={CATEGORIES} product={PRODUCT} />)

      await user.click(imageButton("Przesuń w prawo", 1))

      expect(fileNames()).toEqual(["pierwszy", "trzeci", "drugi"])
      expect(screen.getAllByText("Główne")).toHaveLength(1)
      expect(within(gridItems()[0]!).getByText("Główne")).toBeInTheDocument()
    })

    it("„Przesuń w lewo” zamienia zdjęcie z poprzednim", async () => {
      const user = userEvent.setup()
      renderWithIntl(<AdminProductForm categories={CATEGORIES} product={PRODUCT} />)

      await user.click(imageButton("Przesuń w lewo", 3))

      expect(fileNames()).toEqual(["trzeci", "drugi", "pierwszy"])
      expect(within(gridItems()[0]!).getByText("Główne")).toBeInTheDocument()
    })

    it("„Przesuń w lewo” pierwszego i „Przesuń w prawo” ostatniego zdjęcia są wyłączone, środkowe przyciski nie", () => {
      renderWithIntl(<AdminProductForm categories={CATEGORIES} product={PRODUCT} />)

      expect(imageButton("Przesuń w lewo", 1)).toBeDisabled()
      expect(imageButton("Przesuń w prawo", 3)).toBeDisabled()
      expect(imageButton("Przesuń w prawo", 1)).toBeEnabled()
      expect(imageButton("Przesuń w lewo", 2)).toBeEnabled()
      expect(imageButton("Przesuń w prawo", 2)).toBeEnabled()
      expect(imageButton("Przesuń w lewo", 3)).toBeEnabled()
    })

    it("„Usuń” zdejmuje zdjęcie z siatki, a po usunięciu pierwszego „Główne” dostaje nowe pierwsze", async () => {
      const user = userEvent.setup()
      renderWithIntl(<AdminProductForm categories={CATEGORIES} product={PRODUCT} />)

      await user.click(imageButton("Usuń", 1))

      expect(fileNames()).toEqual(["pierwszy", "drugi"])
      expect(screen.getAllByText("Główne")).toHaveLength(1)
      expect(within(gridItems()[0]!).getByText("Główne")).toBeInTheDocument()
    })

    it("przesunięcie i usunięcie nie wywołują akcji zapisu produktu", async () => {
      const user = userEvent.setup()
      renderWithIntl(<AdminProductForm categories={CATEGORIES} product={PRODUCT} />)

      await user.click(imageButton("Przesuń w prawo", 1))
      await user.click(imageButton("Przesuń w lewo", 3))
      await user.click(imageButton("Usuń", 1))

      expect(mocks.updateProductAction).not.toHaveBeenCalled()
      expect(mocks.createProductAction).not.toHaveBeenCalled()
    })
  })

  it("zapisany wariant nie ma przycisku usuwania, a wariant dodany na stronie ma i da się go usunąć", async () => {
    const user = userEvent.setup()
    renderWithIntl(<AdminProductForm categories={CATEGORIES} product={PRODUCT} />)

    expect(screen.queryByRole("button", { name: /^Usuń wariant/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Dodaj wariant" }))

    expect(screen.getAllByRole("button", { name: /^Usuń wariant/ })).toHaveLength(1)
    await user.click(screen.getByRole("button", { name: "Usuń wariant 3" }))
    expect(screen.getAllByLabelText(/^SKU/)).toHaveLength(2)
    expect(screen.queryByRole("button", { name: /^Usuń wariant/ })).not.toBeInTheDocument()
  })

  it("udany zapis woła akcję edycji z id produktu i id każdego zapisanego wariantu, bez isFeatured, pokazuje „Zmiany zapisane” i zostaje na stronie z zapisanymi wartościami", async () => {
    const user = userEvent.setup()
    mocks.updateProductAction.mockResolvedValue({ status: "success", data: { id: PRODUCT_ID } })
    renderWithIntl(<AdminProductForm categories={CATEGORIES} product={PRODUCT} />)

    await user.click(screen.getByRole("button", { name: "Zapisz produkt" }))

    await waitFor(() =>
      expect(mocks.toastSuccess).toHaveBeenCalledExactlyOnceWith("Zmiany zapisane"),
    )
    expect(mocks.updateProductAction).toHaveBeenCalledExactlyOnceWith(PRODUCT_ID, SAVED_VALUES)
    expect(mocks.updateProductAction.mock.calls[0]![1]).not.toHaveProperty("isFeatured")
    expect(mocks.createProductAction).not.toHaveBeenCalled()
    expect(mocks.push).not.toHaveBeenCalled()
    expect(field("Nazwa")).toHaveValue("Klawiatura Edycja")
    expect(field("Slug")).toHaveValue("klawiatura-edycja")
    expect(prices()).toEqual(["99,99", "120,00"])
  })

  it("„Zapisz” po przesunięciu i usunięciu zdjęć wysyła do akcji edycji listę id zdjęć w kolejności siatki, bez usuniętego", async () => {
    const user = userEvent.setup()
    mocks.updateProductAction.mockResolvedValue({ status: "success", data: { id: PRODUCT_ID } })
    renderWithIntl(<AdminProductForm categories={CATEGORIES} product={PRODUCT} />)

    // Zapisana kolejność d3, d1, d2: ostatnie o jedno miejsce w lewo (d3, d2, d1), potem usunięcie pierwszego (d3).
    await user.click(screen.getByRole("button", { name: "Przesuń w lewo, zdjęcie 3 z 3" }))
    await user.click(screen.getByRole("button", { name: "Usuń, zdjęcie 1 z 3" }))
    await user.click(screen.getByRole("button", { name: "Zapisz produkt" }))

    await waitFor(() => expect(mocks.updateProductAction).toHaveBeenCalledTimes(1))
    expect(mocks.updateProductAction.mock.calls[0]![1].images).toEqual([
      "0a1b2c3d-0000-4000-8000-0000000000d2",
      "0a1b2c3d-0000-4000-8000-0000000000d1",
    ])
  })

  it("nieudany zapis edycji pokazuje toast błędu z traceId w opisie", async () => {
    const user = userEvent.setup()
    mocks.updateProductAction.mockResolvedValue({
      status: "error",
      error: { type: "server", message: "errors.unexpected", traceId: "trace-456" },
    })
    renderWithIntl(<AdminProductForm categories={CATEGORIES} product={PRODUCT} />)

    await user.click(screen.getByRole("button", { name: "Zapisz produkt" }))

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledExactlyOnceWith(
        "Coś poszło nie tak. Spróbuj ponownie.",
        { description: "ID błędu: trace-456" },
      ),
    )
    expect(mocks.toastSuccess).not.toHaveBeenCalled()
  })
})

describe("AdminProductForm: wgrywanie zdjęć", () => {
  const PRODUCT_ID = "0a1b2c3d-0000-4000-8000-0000000000b1"
  const SAVED_ID = "0a1b2c3d-0000-4000-8000-0000000000d1"
  const SAVED_PRODUCT: AdminProductDetail = {
    id: PRODUCT_ID,
    slug: "klawiatura-edycja",
    name: "Klawiatura Edycja",
    brand: null,
    description: DESCRIPTION,
    isActive: true,
    category: { id: KEYBOARDS_ID, name: "Klawiatury" },
    images: [{ id: SAVED_ID, path: "/images/products/zapisane.jpg" }],
    variants: [
      {
        id: "0a1b2c3d-0000-4000-8000-0000000000c1",
        sku: "KB-1",
        price: toMoney("99.99"),
        stock: 5,
        attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" },
      },
    ],
  }
  const UPLOADED = [
    { key: "klucz-a", ufsUrl: "https://app123.ufs.sh/f/klucz-a" },
    { key: "klucz-b", ufsUrl: "https://app123.ufs.sh/f/klucz-b" },
  ]
  const NEW_IMAGES = [
    { url: "https://app123.ufs.sh/f/klucz-a", key: "klucz-a" },
    { url: "https://app123.ufs.sh/f/klucz-b", key: "klucz-b" },
  ]
  const photo = (name = "a.png") => new File(["x"], name, { type: "image/png" })
  const fileInput = (container: HTMLElement) =>
    container.querySelector<HTMLInputElement>('input[type="file"]')!
  const gridSources = () =>
    within(screen.getByRole("list", { name: "Zdjęcia" }))
      .queryAllByRole("img")
      .map((img) => decodeURIComponent(img.getAttribute("src")!))

  it("przy tworzeniu i edycji ma przycisk „Dodaj zdjęcia” z ukrytym polem pliku na wiele plików", () => {
    const create = renderWithIntl(<AdminProductForm categories={CATEGORIES} />)
    expect(screen.getByRole("button", { name: "Dodaj zdjęcia" })).toBeInTheDocument()
    expect(fileInput(create.container)).toHaveAttribute("multiple")
    create.unmount()

    const edit = renderWithIntl(
      <AdminProductForm categories={CATEGORIES} product={SAVED_PRODUCT} />,
    )
    expect(screen.getByRole("button", { name: "Dodaj zdjęcia" })).toBeInTheDocument()
    expect(fileInput(edit.container)).toHaveAttribute("multiple")
  })

  it("wybrane pliki idą do wgrywania, wgrane obrazki dochodzą na koniec siatki z miniaturą z url, a „Zapisz” wysyła je jako {url, key} w tej kolejności", async () => {
    const user = userEvent.setup()
    mocks.startUpload.mockResolvedValue(UPLOADED)
    mocks.updateProductAction.mockResolvedValue({ status: "success", data: { id: PRODUCT_ID } })
    const { container } = renderWithIntl(
      <AdminProductForm categories={CATEGORIES} product={SAVED_PRODUCT} />,
    )
    const files = [photo("a.png"), photo("b.png")]

    await user.upload(fileInput(container), files)

    await waitFor(() => expect(gridSources()).toHaveLength(3))
    expect(mocks.startUpload).toHaveBeenCalledExactlyOnceWith(files)
    const sources = gridSources()
    expect(sources[0]).toContain("zapisane.jpg")
    expect(sources[1]).toContain(NEW_IMAGES[0]!.url)
    expect(sources[2]).toContain(NEW_IMAGES[1]!.url)

    await user.click(screen.getByRole("button", { name: "Zapisz produkt" }))

    await waitFor(() => expect(mocks.updateProductAction).toHaveBeenCalledTimes(1))
    expect(mocks.updateProductAction.mock.calls[0]![1].images).toEqual([SAVED_ID, ...NEW_IMAGES])
  })

  it("przy tworzeniu wgrany obrazek da się przesunąć i usunąć jak zapisany, a „Zapisz” wysyła pozostałe", async () => {
    const user = userEvent.setup()
    mocks.startUpload.mockResolvedValue(UPLOADED)
    mocks.createProductAction.mockResolvedValue({ status: "success", data: { id: "new-id" } })
    const { container } = renderWithIntl(<AdminProductForm categories={CATEGORIES} />)

    await user.upload(fileInput(container), [photo("a.png"), photo("b.png")])
    await waitFor(() => expect(gridSources()).toHaveLength(2))
    await user.click(screen.getByRole("button", { name: "Przesuń w lewo, zdjęcie 2 z 2" }))
    expect(gridSources()[0]).toContain("klucz-b")
    await user.click(screen.getByRole("button", { name: "Usuń, zdjęcie 2 z 2" }))
    expect(gridSources()).toHaveLength(1)

    await fillValidKeyboard(user)
    await user.click(screen.getByRole("button", { name: "Zapisz produkt" }))

    await waitFor(() => expect(mocks.createProductAction).toHaveBeenCalledTimes(1))
    expect(mocks.createProductAction.mock.calls[0]![0].images).toEqual([NEW_IMAGES[1]])
  })

  it("w trakcie wgrywania pokazuje „Wgrywanie…” i wyłącza „Zapisz” do końca wgrywania", async () => {
    const user = userEvent.setup()
    let finish!: (files: typeof UPLOADED) => void
    mocks.startUpload.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const { container } = renderWithIntl(
      <AdminProductForm categories={CATEGORIES} product={SAVED_PRODUCT} />,
    )

    await user.upload(fileInput(container), [photo()])

    expect(await screen.findByText("Wgrywanie…")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Zapisz produkt/ })).toBeDisabled()

    finish(UPLOADED)

    await waitFor(() => expect(screen.queryByText("Wgrywanie…")).not.toBeInTheDocument())
    expect(screen.getByRole("button", { name: "Zapisz produkt" })).toBeEnabled()
  })

  it.each([
    [
      "błąd sieci (wyjątek)",
      () => mocks.startUpload.mockRejectedValue(new Error("Failed to fetch")),
    ],
    [
      "odrzucenie przez serwer lub brak tokena (biblioteka zwraca undefined)",
      () => mocks.startUpload.mockResolvedValue(undefined),
    ],
  ])(
    "%s pokazuje komunikat przy polu zdjęć, a siatka i pozostałe pola zostają bez zmian, a „Zapisz” znów działa",
    async (_name, fail) => {
      const user = userEvent.setup()
      fail()
      const { container } = renderWithIntl(
        <AdminProductForm categories={CATEGORIES} product={SAVED_PRODUCT} />,
      )

      await user.upload(fileInput(container), [photo()])

      const alert = await screen.findByRole("alert")
      expect(alert).toHaveTextContent("Nie udało się wgrać zdjęć. Spróbuj ponownie.")
      expect(gridSources()).toHaveLength(1)
      expect(field("Nazwa")).toHaveValue("Klawiatura Edycja")
      expect(screen.queryByText("Wgrywanie…")).not.toBeInTheDocument()
      expect(screen.getByRole("button", { name: "Zapisz produkt" })).toBeEnabled()
    },
  )

  describe("odrzucenie pliku przy polu zdjęć", () => {
    const MB = 1024 * 1024
    const nineSaved: AdminProductDetail = {
      ...SAVED_PRODUCT,
      images: Array.from({ length: 9 }, (_, i) => ({
        id: `0a1b2c3d-0000-4000-8000-0000000001${String(i).padStart(2, "0")}`,
        path: `/images/products/zapisane-${i}.jpg`,
      })),
    }
    // Pole pliku ma `accept`, które user-event stosuje domyślnie: wyłączamy je, żeby plik o złym typie dotarł do formularza.
    const pick = (container: HTMLElement, files: File[]) =>
      userEvent.setup({ applyAccept: false }).upload(fileInput(container), files)

    it.each([
      [
        "plik typu innego niż JPEG, PNG, WebP",
        new File(["x"], "plan.pdf", { type: "application/pdf" }),
        "Plik „plan.pdf” ma niedozwolony typ. Dozwolone: JPEG, PNG, WebP.",
      ],
      [
        "plik większy niż 4 MB",
        new File([new Uint8Array(4 * MB + 1)], "duze.png", { type: "image/png" }),
        "Plik „duze.png” jest większy niż 4 MB.",
      ],
    ])(
      "%s nie trafia do wgrywania ani do siatki, a przy polu jest komunikat",
      async (_n, file, message) => {
        const { container } = renderWithIntl(
          <AdminProductForm categories={CATEGORIES} product={SAVED_PRODUCT} />,
        )

        await pick(container, [file])

        const section = screen.getByRole("region", { name: "Zdjęcia" })
        expect(await within(section).findByRole("alert")).toHaveTextContent(message)
        expect(mocks.startUpload).not.toHaveBeenCalled()
        expect(gridSources()).toHaveLength(1)
      },
    )

    it("plik o dokładnie 4 MB jest przyjmowany", async () => {
      mocks.startUpload.mockResolvedValue([UPLOADED[0]])
      const { container } = renderWithIntl(
        <AdminProductForm categories={CATEGORIES} product={SAVED_PRODUCT} />,
      )

      await pick(container, [
        new File([new Uint8Array(4 * MB)], "rowne.png", { type: "image/png" }),
      ])

      await waitFor(() => expect(gridSources()).toHaveLength(2))
      expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    })

    it("plik, przez który zapisane i wgrane zdjęcia przekroczyłyby 10, jest odrzucony z komunikatem, a mieszczące się pliki idą do wgrywania", async () => {
      mocks.startUpload.mockResolvedValue([UPLOADED[0]])
      const { container } = renderWithIntl(
        <AdminProductForm categories={CATEGORIES} product={nineSaved} />,
      )
      const fits = photo("miesci.png")

      await pick(container, [fits, photo("za-duzo.png")])

      await waitFor(() => expect(gridSources()).toHaveLength(10))
      expect(mocks.startUpload).toHaveBeenCalledExactlyOnceWith([fits])
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Plik „za-duzo.png” się nie zmieści: produkt może mieć najwyżej 10 zdjęć.",
      )
    })

    it("przy komplecie 10 zdjęć żaden nowy plik nie idzie do wgrywania", async () => {
      const { container } = renderWithIntl(
        <AdminProductForm
          categories={CATEGORIES}
          product={{
            ...nineSaved,
            images: [...nineSaved.images, { id: SAVED_ID, path: "/images/products/dziesiate.jpg" }],
          }}
        />,
      )

      await pick(container, [photo()])

      expect(await screen.findByRole("alert")).toHaveTextContent("najwyżej 10 zdjęć")
      expect(mocks.startUpload).not.toHaveBeenCalled()
      expect(gridSources()).toHaveLength(10)
    })

    it("błąd zapisu PRODUCT_IMAGES_INVALID przy `images` pokazuje swój tekst z rolą alert w sekcji zdjęć", async () => {
      const user = userEvent.setup()
      mocks.updateProductAction.mockResolvedValue({
        status: "error",
        error: {
          type: "business",
          message: "errors.PRODUCT_IMAGES_INVALID",
          fieldErrors: [
            {
              code: "PRODUCT_IMAGES_INVALID",
              message: "PRODUCT_IMAGES_INVALID",
              params: {},
              path: ["images"],
            },
          ],
        },
      })
      renderWithIntl(<AdminProductForm categories={CATEGORIES} product={SAVED_PRODUCT} />)

      await user.click(screen.getByRole("button", { name: "Zapisz produkt" }))

      const section = screen.getByRole("region", { name: "Zdjęcia" })
      expect(await within(section).findByRole("alert")).toHaveTextContent(
        "Nie można zapisać zdjęć: lista zawiera zdjęcie spoza tego produktu",
      )
      expect(mocks.toastError).not.toHaveBeenCalled()
    })
  })
})
