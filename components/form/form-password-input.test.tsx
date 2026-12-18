import { zodResolver } from "@hookform/resolvers/zod"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { FormProvider, useForm, type UseFormProps } from "react-hook-form"
import { describe, expect, it } from "vitest"
import * as z from "zod"

import "@/lib/validation/zod-error-map"

import { renderWithIntl } from "@/tests/intl"

import { FormPasswordInput } from "./form-password-input"

type FieldValues = { password: string }

function renderInForm(
  field: ReactNode,
  formOptions: UseFormProps<FieldValues> = {},
  intl?: Parameters<typeof renderWithIntl>[1],
) {
  function Wrapper() {
    const methods = useForm<FieldValues>({
      mode: "onTouched",
      defaultValues: { password: "" },
      ...formOptions,
    })
    return <FormProvider {...methods}>{field}</FormProvider>
  }
  return renderWithIntl(<Wrapper />, intl)
}

describe("FormPasswordInput", () => {
  it("przełącza widoczność hasła po kliknięciu w ikonę oka", async () => {
    const user = userEvent.setup()
    renderInForm(<FormPasswordInput<FieldValues> name="password" label="Hasło" />)

    const input = screen.getByLabelText("Hasło") as HTMLInputElement
    expect(input.type).toBe("password")

    const toggle = screen.getByRole("button", { name: "Pokaż hasło" })
    await user.click(toggle)

    expect(input.type).toBe("text")
    expect(screen.getByRole("button", { name: "Ukryj hasło" })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Ukryj hasło" }))
    expect(input.type).toBe("password")
  })

  it("po blur wyświetla polski komunikat błędu (dziedziczy logikę FormTextInput)", async () => {
    const user = userEvent.setup()
    const schema = z.object({ password: z.string().min(8) })
    renderInForm(<FormPasswordInput<FieldValues> name="password" label="Hasło" />, {
      resolver: zodResolver(schema),
    })

    const input = screen.getByLabelText("Hasło")
    await user.click(input)
    await user.tab()

    expect(await screen.findByText("Wymagane co najmniej 8 znaków")).toBeInTheDocument()
    expect(input).toHaveAttribute("aria-invalid", "true")
  })

  it("w „en” podpisuje przycisk oka tekstem EN", () => {
    renderInForm(
      <FormPasswordInput<FieldValues> name="password" label="Password" />,
      {},
      {
        locale: "en",
        messages: { forms: { passwordToggle: { show: "Show password", hide: "Hide password" } } },
      },
    )

    expect(screen.getByRole("button", { name: "Show password" })).toBeInTheDocument()
  })
})
