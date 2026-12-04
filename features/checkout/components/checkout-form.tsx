"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"

import { FormTextInput } from "@/components/form/form-text-input"
import { placeOrderSchema, type PlaceOrderInput } from "@/features/orders/schemas"
import { t } from "@/i18n/translate"

// Jeden formularz kasy (D1) ze wspólnym schematem zamówienia; kolejne kroki dojdą jako warunkowo renderowane sekcje.
// `defaultEmail`: e-mail konta zalogowanego (R10) albo pusty ciąg dla gościa.
export function CheckoutForm({ defaultEmail }: { defaultEmail: string }) {
  const form = useForm<PlaceOrderInput>({
    resolver: zodResolver(placeOrderSchema),
    mode: "onSubmit",
    defaultValues: {
      email: defaultEmail,
      shippingAddress: { fullName: "", line1: "", line2: "", city: "", postalCode: "" },
    },
  })

  return (
    <FormProvider {...form}>
      <form onSubmit={(event) => event.preventDefault()} noValidate className="flex flex-col gap-6">
        <h2 className="text-xl font-semibold leading-7">{t("checkout.steps.contact")}</h2>
        <FormTextInput<PlaceOrderInput>
          name="email"
          type="email"
          label={t("checkout.fields.email")}
          autoComplete="email"
        />
      </form>
    </FormProvider>
  )
}
