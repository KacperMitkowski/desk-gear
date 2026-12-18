import { zodResolver } from "@hookform/resolvers/zod"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FormProvider, useForm, useWatch } from "react-hook-form"
import { describe, expect, it } from "vitest"
import * as z from "zod"

import "@/lib/validation/zod-error-map"

import { renderWithIntl } from "@/tests/intl"

import { FormFieldArray } from "./form-field-array"
import { FormTextInput } from "./form-text-input"

type Row = { sku: string; saved: boolean }
type Values = { variants: Row[] }

const schema = z.object({
  variants: z.array(z.object({ sku: z.string(), saved: z.boolean() })).min(1),
})

function Preview() {
  const variants = useWatch<Values, "variants">({ name: "variants" })
  return <output data-testid="values">{JSON.stringify(variants)}</output>
}

function renderArray(
  defaultRows: Row[],
  intl?: Parameters<typeof renderWithIntl>[1],
  errorMessages: Record<string, string> = { too_small: "Dodaj co najmniej jeden wariant" },
) {
  function Wrapper() {
    const methods = useForm<Values>({
      defaultValues: { variants: defaultRows },
      resolver: zodResolver(schema),
    })
    return (
      <FormProvider {...methods}>
        <form onSubmit={methods.handleSubmit(() => {})}>
          <FormFieldArray<Values>
            name="variants"
            emptyValue={{ sku: "NOWY", saved: false }}
            addLabel="Dodaj wariant"
            removeLabel={(index) => `Usuń wariant ${index + 1}`}
            isRemovable={(_index, row) => !(row as unknown as Row).saved}
            errorMessages={errorMessages}
          >
            {(index) => (
              <FormTextInput<Values> name={`variants.${index}.sku`} label={`SKU ${index + 1}`} />
            )}
          </FormFieldArray>
          <button type="submit">Zapisz</button>
          <Preview />
        </form>
      </FormProvider>
    )
  }
  renderWithIntl(<Wrapper />, intl)
}

function values(): Row[] {
  return JSON.parse(screen.getByTestId("values").textContent ?? "[]")
}

describe("FormFieldArray", () => {
  it("przycisk dodawania dopisuje wiersz zbudowany z pustej wartości", async () => {
    const user = userEvent.setup()
    renderArray([{ sku: "A-1", saved: true }])

    await user.click(screen.getByRole("button", { name: "Dodaj wariant" }))

    expect(values()).toEqual([
      { sku: "A-1", saved: true },
      { sku: "NOWY", saved: false },
    ])
    expect(screen.getByLabelText("SKU 2")).toHaveValue("NOWY")
  })

  it("przycisk usuwania wycina dokładnie ten wiersz z wartości formularza", async () => {
    const user = userEvent.setup()
    renderArray([
      { sku: "X-1", saved: false },
      { sku: "X-2", saved: false },
      { sku: "X-3", saved: false },
    ])

    await user.click(screen.getByRole("button", { name: "Usuń wariant 2" }))

    expect(values().map((row) => row.sku)).toEqual(["X-1", "X-3"])
    expect(screen.queryByLabelText("SKU 3")).toBeNull()
  })

  it("wiersz oznaczony jako nieusuwalny nie ma przycisku usuwania", () => {
    renderArray([
      { sku: "S-1", saved: true },
      { sku: "N-1", saved: false },
    ])

    expect(screen.queryByRole("button", { name: "Usuń wariant 1" })).toBeNull()
    expect(screen.getByRole("button", { name: "Usuń wariant 2" })).toBeInTheDocument()
  })

  it("błąd całej listy pojawia się pod listą z komunikatem z nadpisania", async () => {
    const user = userEvent.setup()
    renderArray([{ sku: "X-1", saved: false }])

    await user.click(screen.getByRole("button", { name: "Usuń wariant 1" }))
    await user.click(screen.getByRole("button", { name: "Zapisz" }))

    const error = await screen.findByText("Dodaj co najmniej jeden wariant")
    const addButton = screen.getByRole("button", { name: "Dodaj wariant" })
    expect(addButton.compareDocumentPosition(error) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it("w „en” błąd całej listy dostaje komunikat EN wybrany tym samym kluczem co w „pl”", async () => {
    const user = userEvent.setup()
    renderArray(
      [{ sku: "X-1", saved: false }],
      {
        locale: "en",
        messages: { errors: { too_small: { string: "At least {minimum} characters required" } } },
      },
      {},
    )

    await user.click(screen.getByRole("button", { name: "Usuń wariant 1" }))
    await user.click(screen.getByRole("button", { name: "Zapisz" }))

    expect(await screen.findByText("At least 1 characters required")).toBeInTheDocument()
  })
})
