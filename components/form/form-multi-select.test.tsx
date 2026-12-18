import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FormProvider, useForm } from "react-hook-form"
import { describe, expect, it } from "vitest"

import { renderWithIntl } from "@/tests/intl"

import { FormMultiSelect } from "./form-multi-select"

type Values = { value: string[] }

const OPTIONS = [
  { value: "a", label: "Alfa" },
  { value: "b", label: "Beta" },
]

function renderField(defaultValue: string[] = []) {
  function Wrapper() {
    const methods = useForm<Values>({ defaultValues: { value: defaultValue } })
    return (
      <FormProvider {...methods}>
        <FormMultiSelect<Values>
          name="value"
          label="Marka"
          placeholder="Wszystkie marki"
          options={OPTIONS}
        />
      </FormProvider>
    )
  }
  renderWithIntl(<Wrapper />)
  return screen.getByRole("button", { name: /^Marka/ })
}

describe("FormMultiSelect", () => {
  it("bez wyboru pokazuje placeholder", () => {
    expect(renderField()).toHaveTextContent("Wszystkie marki")
  })

  it("pozwala zaznaczyć kilka opcji bez zamykania listy", async () => {
    const user = userEvent.setup()
    const trigger = renderField()

    await user.click(trigger)
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Alfa" }))
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Beta" }))

    expect(screen.getByRole("menuitemcheckbox", { name: "Alfa" })).toBeChecked()
    expect(trigger).toHaveTextContent("Alfa, Beta")
  })

  it("ponowny wybór odznacza opcję", async () => {
    const user = userEvent.setup()
    const trigger = renderField(["a", "b"])

    await user.click(trigger)
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Alfa" }))

    expect(trigger).toHaveTextContent(/^Beta$/)
  })

  it("wartość spoza opcji da się odznaczyć", async () => {
    const user = userEvent.setup()
    const trigger = renderField(["nieznana", "b"])
    expect(trigger).toHaveTextContent("nieznana, Beta")

    await user.click(trigger)
    await user.click(screen.getByRole("menuitemcheckbox", { name: "nieznana" }))

    expect(trigger).toHaveTextContent(/^Beta$/)
    expect(screen.queryByRole("menuitemcheckbox", { name: "nieznana" })).toBeNull()
  })
})
