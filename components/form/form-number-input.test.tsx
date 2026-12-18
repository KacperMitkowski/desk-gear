import { zodResolver } from "@hookform/resolvers/zod"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { FormProvider, useForm, type Resolver, type UseFormProps } from "react-hook-form"
import { describe, expect, it } from "vitest"
import * as z from "zod"

import "@/lib/validation/zod-error-map"

import { renderWithIntl } from "@/tests/intl"

import { FormNumberInput } from "./form-number-input"

type FieldValues = { value: number | undefined }

function renderInForm(
  field: ReactNode,
  formOptions: UseFormProps<FieldValues> = {},
  intl?: Parameters<typeof renderWithIntl>[1],
) {
  function Wrapper() {
    const methods = useForm<FieldValues>({
      mode: "onTouched",
      defaultValues: { value: undefined },
      ...formOptions,
    })
    return <FormProvider {...methods}>{field}</FormProvider>
  }
  return renderWithIntl(<Wrapper />, intl)
}

describe("FormNumberInput", () => {
  it("renderuje label powiązany z inputem", () => {
    renderInForm(<FormNumberInput<FieldValues> name="value" label="Ilość" />)
    expect(screen.getByLabelText("Ilość")).toBeInTheDocument()
  })

  it("po blur pokazuje liczbowy komunikat błędu z resolveErrorMessage + i18n", async () => {
    const user = userEvent.setup()
    const schema = z.object({ value: z.number().min(1) })
    renderInForm(<FormNumberInput<FieldValues> name="value" label="Ilość" />, {
      resolver: zodResolver(schema) as Resolver<FieldValues>,
    })

    const input = screen.getByLabelText("Ilość")
    await user.type(input, "0")
    await user.tab()

    // Wariant "number" z i18n (errors.too_small.number), nie "string".
    expect(await screen.findByText("Wartość musi być co najmniej 1")).toBeInTheDocument()
  })

  it("override per pole zastępuje komunikat z i18n", async () => {
    const user = userEvent.setup()
    const schema = z.object({ value: z.number().min(1) })
    renderInForm(
      <FormNumberInput<FieldValues>
        name="value"
        label="Ilość"
        errorMessages={{ too_small: "Minimum 1 sztuka" }}
      />,
      { resolver: zodResolver(schema) as Resolver<FieldValues> },
    )

    const input = screen.getByLabelText("Ilość")
    await user.type(input, "0")
    await user.tab()

    expect(await screen.findByText("Minimum 1 sztuka")).toBeInTheDocument()
    expect(screen.queryByText("Wartość musi być co najmniej 1")).not.toBeInTheDocument()
  })

  it('ustawia aria-invalid="true" gdy pole ma błąd', async () => {
    const user = userEvent.setup()
    const schema = z.object({ value: z.number().min(1) })
    renderInForm(<FormNumberInput<FieldValues> name="value" label="Ilość" />, {
      resolver: zodResolver(schema) as Resolver<FieldValues>,
    })

    const input = screen.getByLabelText("Ilość")
    expect(input).toHaveAttribute("aria-invalid", "false")

    await user.type(input, "0")
    await user.tab()

    expect(input).toHaveAttribute("aria-invalid", "true")
  })

  it("wpisanie liczby aktualizuje wartość pola", async () => {
    const user = userEvent.setup()
    renderInForm(<FormNumberInput<FieldValues> name="value" label="Ilość" />)

    const input = screen.getByLabelText("Ilość") as HTMLInputElement
    await user.type(input, "5")

    expect(input.value).toBe("5")
  })

  it("przy wartości domyślnej wyczyszczone pole zostaje puste, a wpisanie 5 daje „5”", async () => {
    const user = userEvent.setup()
    let submitted: FieldValues | undefined
    function Wrapper() {
      const methods = useForm<FieldValues>({ defaultValues: { value: 1 } })
      return (
        <FormProvider {...methods}>
          <form
            onSubmit={methods.handleSubmit((data) => {
              submitted = data
            })}
          >
            <FormNumberInput<FieldValues> name="value" label="Ilość" />
            <button type="submit">Zapisz</button>
          </form>
        </FormProvider>
      )
    }
    renderWithIntl(<Wrapper />)

    const input = screen.getByLabelText("Ilość") as HTMLInputElement
    expect(input.value).toBe("1")

    await user.clear(input)
    expect(input.value).toBe("")

    await user.type(input, "5")
    expect(input.value).toBe("5")

    await user.click(screen.getByRole("button", { name: "Zapisz" }))
    expect(submitted).toEqual({ value: 5 })
  })

  it("w „en” pokazuje liczbowy komunikat błędu EN (wariant „number”)", async () => {
    const user = userEvent.setup()
    const schema = z.object({ value: z.number().min(1) })
    renderInForm(
      <FormNumberInput<FieldValues> name="value" label="Quantity" />,
      { resolver: zodResolver(schema) as Resolver<FieldValues> },
      {
        locale: "en",
        messages: { errors: { too_small: { number: "The value must be at least {minimum}" } } },
      },
    )

    await user.type(screen.getByLabelText("Quantity"), "0")
    await user.tab()

    expect(await screen.findByText("The value must be at least 1")).toBeInTheDocument()
  })
})
