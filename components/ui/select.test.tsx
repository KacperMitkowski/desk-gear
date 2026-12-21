import { render, screen } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import { describe, expect, it } from "vitest"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

function OpenSelect() {
  return (
    <Select open value="a">
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="a">Opcja</SelectItem>
      </SelectContent>
    </Select>
  )
}

describe("SelectContent", () => {
  it("ma lang języka providera, gdy provider ma język en", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{}}>
        <OpenSelect />
      </NextIntlClientProvider>,
    )

    expect(screen.getByRole("listbox")).toHaveAttribute("lang", "en")
  })

  it("ma lang najbliższego providera, gdy pl jest zagnieżdżony w en", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{}}>
        <NextIntlClientProvider locale="pl" messages={{}}>
          <OpenSelect />
        </NextIntlClientProvider>
      </NextIntlClientProvider>,
    )

    expect(screen.getByRole("listbox")).toHaveAttribute("lang", "pl")
  })
})
