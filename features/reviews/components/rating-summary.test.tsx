import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { messagesEn } from "@/i18n/messages"
import { renderWithIntl } from "@/tests/intl"

import { RatingSummary } from "./rating-summary"

// Szerokość wypełnienia każdej z pięciu gwiazdek, w procentach (D4).
function fills(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>("[data-star-fill]")).map(
    (element) => element.style.width,
  )
}

describe("RatingSummary", () => {
  it("po polsku pokazuje pięć gwiazdek wypełnionych proporcjonalnie do średniej, średnią z przecinkiem i liczbę opinii", () => {
    const { container } = renderWithIntl(<RatingSummary rating={{ average: 4.3, count: 12 }} />)

    expect(fills(container)).toEqual(["100%", "100%", "100%", "100%", "30%"])
    expect(screen.getByText("4,3")).toBeInTheDocument()
    expect(screen.getByText("12 opinii")).toBeInTheDocument()
  })

  it("po angielsku pokazuje średnią z kropką i liczbę opinii", () => {
    renderWithIntl(<RatingSummary rating={{ average: 4.3, count: 12 }} />, {
      locale: "en",
      messages: messagesEn,
    })

    expect(screen.getByText("4.3")).toBeInTheDocument()
    expect(screen.getByText("12 reviews")).toBeInTheDocument()
  })

  it.each([
    [1, "1 opinia"],
    [2, "2 opinie"],
    [3, "3 opinie"],
    [5, "5 opinii"],
    [12, "12 opinii"],
    [22, "22 opinie"],
  ])("po polsku liczba opinii %i brzmi „%s”", (count, text) => {
    renderWithIntl(<RatingSummary rating={{ average: 4, count }} />)

    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it.each([
    [1, "1 review"],
    [12, "12 reviews"],
  ])("po angielsku liczba opinii %i brzmi „%s”", (count, text) => {
    renderWithIntl(<RatingSummary rating={{ average: 4, count }} />, {
      locale: "en",
      messages: messagesEn,
    })

    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it("zaokrągla średnią do jednego miejsca po przecinku, a gwiazdki wypełnia wg niezaokrąglonej wartości", () => {
    const { container } = renderWithIntl(<RatingSummary rating={{ average: 36 / 13, count: 13 }} />)

    expect(screen.getByText("2,8")).toBeInTheDocument()
    expect(fills(container).map((width) => Math.round(parseFloat(width)))).toEqual([
      100, 100, 77, 0, 0,
    ])
  })

  it("z adresem robi z całości link, a czytnik ekranu dostaje ocenę i liczbę opinii", () => {
    renderWithIntl(<RatingSummary rating={{ average: 4.3, count: 3 }} href="#reviews" />)

    const link = screen.getByRole("link", { name: /^Ocena: 4,3 z 5,? 3 opinie$/ })
    expect(link).toHaveAttribute("href", "#reviews")
  })

  it("bez adresu nie jest linkiem", () => {
    renderWithIntl(<RatingSummary rating={{ average: 4.3, count: 3 }} />)

    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })

  it("dla produktu bez opinii niczego nie pokazuje", () => {
    const { container } = renderWithIntl(<RatingSummary rating={null} href="#reviews" />)

    expect(container).toBeEmptyDOMElement()
  })
})
