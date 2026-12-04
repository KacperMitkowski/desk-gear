"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useRef, useState } from "react"
import { FormProvider, useForm } from "react-hook-form"

import { FormTextInput } from "@/components/form/form-text-input"
import { Button } from "@/components/ui/button"
import type { Cart } from "@/features/cart/types"
import { placeOrderSchema, type PlaceOrderInput } from "@/features/orders/schemas"
import { t } from "@/i18n/translate"

import { CheckoutStepBar, type CheckoutStep } from "./checkout-step-bar"
import { CheckoutSummary } from "./checkout-summary"

type Step = CheckoutStep

const STEP_TITLE_KEYS = {
  1: "checkout.steps.contact",
  2: "checkout.steps.address",
  3: "checkout.steps.summary",
} as const satisfies Record<Step, string>

// Pola walidowane przy „Dalej” na danym kroku (R4).
const STEP_FIELDS = {
  1: ["email"],
  2: [
    "shippingAddress.fullName",
    "shippingAddress.line1",
    "shippingAddress.line2",
    "shippingAddress.city",
    "shippingAddress.postalCode",
  ],
} as const

// Jeden formularz kasy (D1) ze wspólnym schematem zamówienia; kroki to warunkowo renderowane sekcje.
// `defaultEmail`: e-mail konta zalogowanego (R10) albo pusty ciąg dla gościa.
// `cart`: koszyk odczytany przez stronę; pozycje i kwoty widać tylko na Podsumowaniu (R9, D5).
export function CheckoutForm({ defaultEmail, cart }: { defaultEmail: string; cart: Cart }) {
  const [step, setStep] = useState<Step>(1)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const previousStep = useRef<Step>(step)
  const form = useForm<PlaceOrderInput>({
    resolver: zodResolver(placeOrderSchema),
    mode: "onSubmit",
    defaultValues: {
      email: defaultEmail,
      shippingAddress: { fullName: "", line1: "", line2: "", city: "", postalCode: "" },
    },
  })

  // Po każdej zmianie kroku fokus trafia na nagłówek nowego kroku (R8, D4); przy pierwszym renderze nie.
  useEffect(() => {
    if (previousStep.current === step) return
    previousStep.current = step
    headingRef.current?.focus()
  }, [step])

  function goBack() {
    setStep((current) => (current - 1) as Step)
  }

  async function goNext() {
    const valid = await form.trigger(STEP_FIELDS[step as 1 | 2], { shouldFocus: true })
    if (valid) setStep((current) => (current + 1) as Step)
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={(event) => event.preventDefault()} noValidate className="flex flex-col gap-6">
        <CheckoutStepBar currentStep={step} onSelectStep={setStep} />
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold leading-7 outline-none">
          {t(STEP_TITLE_KEYS[step])}
        </h2>
        {step === 1 && (
          <>
            <FormTextInput<PlaceOrderInput>
              name="email"
              type="email"
              label={t("checkout.fields.email")}
              autoComplete="email"
            />
          </>
        )}
        {step === 2 && (
          <>
            <FormTextInput<PlaceOrderInput>
              name="shippingAddress.fullName"
              label={t("checkout.fields.fullName")}
              autoComplete="name"
            />
            <FormTextInput<PlaceOrderInput>
              name="shippingAddress.line1"
              label={t("checkout.fields.line1")}
              autoComplete="address-line1"
            />
            <FormTextInput<PlaceOrderInput>
              name="shippingAddress.line2"
              label={t("checkout.fields.line2")}
              autoComplete="address-line2"
            />
            <FormTextInput<PlaceOrderInput>
              name="shippingAddress.postalCode"
              label={t("checkout.fields.postalCode")}
              description={t("checkout.fields.postalCodeHint")}
              autoComplete="postal-code"
              inputMode="numeric"
              type="text"
            />
            <FormTextInput<PlaceOrderInput>
              name="shippingAddress.city"
              label={t("checkout.fields.city")}
              autoComplete="address-level2"
            />
            <p className="text-sm text-muted-foreground">{t("checkout.fields.country")}</p>
          </>
        )}
        {step === 3 && (
          <CheckoutSummary
            cart={cart}
            email={form.getValues("email")}
            address={form.getValues("shippingAddress")}
            onEditContact={() => setStep(1)}
            onEditAddress={() => setStep(2)}
          />
        )}
        <div className="flex gap-3">
          {step > 1 && (
            <Button type="button" size="lg" variant="outline" onClick={goBack}>
              {t("checkout.actions.back")}
            </Button>
          )}
          {step < 3 && (
            <Button type="button" size="lg" onClick={goNext}>
              {t("checkout.actions.next")}
            </Button>
          )}
        </div>
      </form>
    </FormProvider>
  )
}
