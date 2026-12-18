import { render, screen } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import { describe, expect, it } from "vitest"

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

function OpenDialog() {
  return (
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogTitle>Tytuł</AlertDialogTitle>
        <AlertDialogDescription>Opis</AlertDialogDescription>
      </AlertDialogContent>
    </AlertDialog>
  )
}

describe("AlertDialogContent", () => {
  it("ma lang języka providera, gdy provider ma język en", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{}}>
        <OpenDialog />
      </NextIntlClientProvider>,
    )

    expect(screen.getByRole("alertdialog")).toHaveAttribute("lang", "en")
  })

  it("ma lang najbliższego providera, gdy pl jest zagnieżdżony w en", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{}}>
        <NextIntlClientProvider locale="pl" messages={{}}>
          <OpenDialog />
        </NextIntlClientProvider>
      </NextIntlClientProvider>,
    )

    expect(screen.getByRole("alertdialog")).toHaveAttribute("lang", "pl")
  })
})
