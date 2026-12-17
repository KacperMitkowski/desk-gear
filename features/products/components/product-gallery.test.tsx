import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

// next/image sprowadzamy do prostego <img> (jsdom nie optymalizuje obrazów); `fill` nie jest atrybutem <img>.
vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
    const imgProps = { ...props }
    delete imgProps.fill
    delete imgProps.priority
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    return <img {...imgProps} />
  },
}))

import { renderWithIntl } from "@/tests/intl"

import { ProductGallery } from "./product-gallery"

const IMAGES = [
  { path: "/products/a.jpg", alt: "Główne" },
  { path: "/products/b.jpg", alt: "Drugie" },
  { path: "/products/c.jpg", alt: "Trzecie" },
]

function largeImage() {
  return screen.getByTestId("gallery-main").querySelector("img")
}

describe("ProductGallery", () => {
  it("pokazuje pierwsze zdjęcie jako duże i miniaturę dla każdego zdjęcia w podanej kolejności", () => {
    renderWithIntl(<ProductGallery images={IMAGES} />)

    expect(largeImage()).toHaveAttribute("src", "/products/a.jpg")
    expect(largeImage()).toHaveAttribute("alt", "Główne")
    const thumbs = screen.getAllByRole("button")
    expect(thumbs).toHaveLength(3)
    expect(thumbs.map((b) => b.querySelector("img")?.getAttribute("src"))).toEqual([
      "/products/a.jpg",
      "/products/b.jpg",
      "/products/c.jpg",
    ])
  })

  it("po kliknięciu miniatury zastępuje duże zdjęcie tym zdjęciem", async () => {
    renderWithIntl(<ProductGallery images={IMAGES} />)

    await userEvent.click(screen.getByRole("button", { name: "Pokaż zdjęcie 3 z 3" }))

    expect(largeImage()).toHaveAttribute("src", "/products/c.jpg")
    expect(largeImage()).toHaveAttribute("alt", "Trzecie")
  })

  it("miniatury są dostępne z klawiatury (Tab, Enter) i mają etykiety z tłumaczeń", async () => {
    renderWithIntl(<ProductGallery images={IMAGES} />)

    await userEvent.tab()
    expect(screen.getByRole("button", { name: "Pokaż zdjęcie 1 z 3" })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole("button", { name: "Pokaż zdjęcie 2 z 3" })).toHaveFocus()
    await userEvent.keyboard("{Enter}")

    expect(largeImage()).toHaveAttribute("src", "/products/b.jpg")
  })

  it("przy jednym zdjęciu nie pokazuje miniatur", () => {
    renderWithIntl(<ProductGallery images={[IMAGES[0]!]} />)

    expect(largeImage()).toHaveAttribute("src", "/products/a.jpg")
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("bez zdjęć pokazuje placeholder zdjęcia produktu", () => {
    renderWithIntl(<ProductGallery images={[]} />)

    expect(screen.getByRole("img", { name: "Brak zdjęcia" })).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("w języku en z komunikatem EN etykiety miniatur są po angielsku", () => {
    renderWithIntl(<ProductGallery images={IMAGES} />, {
      locale: "en",
      messages: {
        products: { detail: { gallery: { showImage: "Show image {index} of {total}" } } },
      },
    })

    expect(screen.getByRole("button", { name: "Show image 2 of 3" })).toBeInTheDocument()
  })
})
