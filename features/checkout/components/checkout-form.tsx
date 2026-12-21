"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle } from "lucide-react"
import { useTranslations } from "next-intl"
import Link from "next/link"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { FormProvider, useForm, useWatch, type Path } from "react-hook-form"
import { toast } from "sonner"

import { FormCheckbox } from "@/components/form/form-checkbox"
import { FormSubmitButton } from "@/components/form/form-submit-button"
import { FormTextInput } from "@/components/form/form-text-input"
import { useErrorTranslator } from "@/components/form/use-error-translator"
import { Button } from "@/components/ui/button"
import type { Cart } from "@/features/cart/types"
import { placeOrderAction } from "@/features/orders/actions/place-order.action"
import {
  normalizeNip,
  normalizePostalCode,
  placeOrderSchema,
  type PlaceOrderInput,
} from "@/features/orders/schemas"
import type { ActionResult } from "@/lib/actions/action-result"
import { ROUTES } from "@/lib/routes"

import { CheckoutStepBar, type CheckoutStep } from "./checkout-step-bar"
import { CheckoutSummary, type CheckoutInvoice } from "./checkout-summary"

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

// Pola faktury walidowane razem z adresem tylko przy zaznaczonym „Chcę fakturę na firmę” (R10, R11).
const INVOICE_FIELDS = ["companyName", "vatId"] as const

// Pola adresu faktury walidowane dodatkowo, gdy „taki sam jak adres dostawy” jest odznaczone (R10, R11).
const INVOICE_ADDRESS_FIELDS = [
  "billingAddress.line1",
  "billingAddress.line2",
  "billingAddress.city",
  "billingAddress.postalCode",
] as const

type OrderError = Extract<ActionResult<string>, { status: "error" }>["error"]

// Krok, na którym leży pole o danej pełnej ścieżce błędu (R17); nieznana ścieżka nie ma kroku.
function stepOfPath(path: (string | number)[]): Step | null {
  if (path[0] === "email") return 1
  if (path[0] === "shippingAddress") return 2
  if (path[0] === "companyName" || path[0] === "vatId" || path[0] === "billingAddress") return 2
  return null
}

// Wartości formularza dla akcji bez pól ukrytych: przy odznaczonej fakturze bez danych faktury,
// przy zaznaczonym „taki sam” bez adresu faktury (R11, D8).
function toOrderInput(values: PlaceOrderInput): PlaceOrderInput {
  const { invoiceRequired, companyName, vatId, billingSameAsShipping, billingAddress, ...order } =
    values
  if (invoiceRequired !== true) return order
  const invoice = { ...order, invoiceRequired, companyName, vatId, billingSameAsShipping }
  return billingSameAsShipping === false ? { ...invoice, billingAddress } : invoice
}

// Dane bloku „Faktura” z wartości formularza (R3-R7): bez zaznaczonej opcji null, ukryte pola faktury nie wchodzą.
// Wartości w formularzu zostają takie, jak wpisano; NIP i kod pocztowy normalizujemy tylko do pokazania.
function toInvoiceSummary(values: PlaceOrderInput): CheckoutInvoice | null {
  if (values.invoiceRequired !== true) return null
  const { shippingAddress, billingAddress } = values
  const address = values.billingSameAsShipping === false ? billingAddress : shippingAddress
  return {
    companyName: (values.companyName ?? "").trim(),
    vatId: normalizeNip(values.vatId ?? "").trim(),
    line1: (address?.line1 ?? "").trim(),
    line2: address?.line2?.trim() || undefined,
    postalCode: normalizePostalCode((address?.postalCode ?? "").trim()),
    city: (address?.city ?? "").trim(),
  }
}

// Jeden formularz kasy (D1) ze wspólnym schematem zamówienia; kroki to warunkowo renderowane sekcje.
// `defaultEmail`: e-mail konta zalogowanego (R10) albo pusty ciąg dla gościa.
// `cart`: koszyk odczytany przez stronę; pozycje i kwoty widać tylko na Podsumowaniu (R9, D5).
export function CheckoutForm({ defaultEmail, cart }: { defaultEmail: string; cart: Cart }) {
  const t = useTranslations()
  const translate = useErrorTranslator()
  const [step, setStep] = useState<Step>(1)
  // Po sukcesie przycisk zostaje zablokowany do końca nawigacji na Stripe Checkout (R4).
  const [redirecting, setRedirecting] = useState(false)
  // Błąd biznesowy (R16) widać na Podsumowaniu z linkiem do koszyka; dane formularza zostają.
  const [businessError, setBusinessError] = useState<OrderError | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const previousStep = useRef<Step>(step)
  const form = useForm<PlaceOrderInput>({
    // `raw`: do akcji idą wartości formularza, nie wynik parsowania; akcja parsuje je tym samym
    // schematem (R12), a jego wynik (bez `companyName`, `billingSameAsShipping`) nie przeszedłby ponownie.
    resolver: zodResolver(placeOrderSchema, undefined, { raw: true }),
    mode: "onSubmit",
    defaultValues: {
      email: defaultEmail,
      shippingAddress: { fullName: "", line1: "", line2: "", city: "", postalCode: "" },
      invoiceRequired: false,
      companyName: "",
      vatId: "",
      billingSameAsShipping: true,
      billingAddress: { line1: "", line2: "", city: "", postalCode: "" },
    },
  })
  const invoiceRequired = useWatch({ control: form.control, name: "invoiceRequired" }) === true
  const billingSameAsShipping =
    useWatch({ control: form.control, name: "billingSameAsShipping" }) !== false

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
    // Pola faktury ukryte przy odznaczonej opcji lub zaznaczonym „taki sam” nie są walidowane, ale zachowują wartości (R11, D8).
    const fields: Path<PlaceOrderInput>[] = [...STEP_FIELDS[step as 1 | 2]]
    if (step === 2 && invoiceRequired) {
      fields.push(...INVOICE_FIELDS)
      if (!billingSameAsShipping) fields.push(...INVOICE_ADDRESS_FIELDS)
    }
    const valid = await form.trigger(fields, { shouldFocus: true })
    if (!valid) return
    // Podsumowanie pokazuje wartości formularza: kod wpisany bez myślnika pokazujemy tak, jak zapisze go serwer.
    if (step === 2) {
      const postalCode = form.getValues("shippingAddress.postalCode")
      form.setValue("shippingAddress.postalCode", normalizePostalCode(postalCode.trim()))
    }
    setStep((current) => (current + 1) as Step)
  }

  function showValidationErrors(error: OrderError) {
    const steps: Step[] = []
    for (const fieldError of error.fieldErrors ?? []) {
      const fieldStep = stepOfPath(fieldError.path)
      if (!fieldStep) continue
      // Pełna ścieżka z kropkami, także zagnieżdżona (D10), a nie tylko pierwszy segment.
      form.setError(fieldError.path.join(".") as Path<PlaceOrderInput>, {
        message: fieldError.message,
      })
      steps.push(fieldStep)
    }
    if (steps.length === 0) {
      // Błąd bez pola formularza nie może zniknąć bez śladu: pokazujemy go jak błąd biznesowy.
      setBusinessError(error)
      return
    }
    setStep(Math.min(...steps) as Step)
  }

  async function placeOrder(values: PlaceOrderInput) {
    setBusinessError(null)
    // Nieudane żądanie (zerwane połączenie, akcja nieznana po wdrożeniu) odrzuca obietnicę zamiast zwrócić
    // ActionResult: bez tego klient nie dostałby żadnej informacji. Bez ponawiania, serwer mógł już przyjąć zamówienie.
    const result = await placeOrderAction(toOrderInput(values)).catch(() => null)
    if (!result) {
      toast.error(t("errors.unexpected"))
      return
    }
    if (result.status === "success") {
      setRedirecting(true)
      // Pełna nawigacja: strona Stripe Checkout jest na innej domenie, router Next.js jej nie obsłuży.
      window.location.assign(result.data)
      return
    }

    const { error } = result
    switch (error.type) {
      case "validation":
        showValidationErrors(error)
        break
      case "business":
        setBusinessError(error)
        break
      default:
        toast.error(t(error.message), {
          description: error.traceId
            ? t("checkout.errors.traceId", { traceId: error.traceId })
            : undefined,
        })
    }
  }

  // Na krokach 1 i 2 Enter nic nie wysyła; zamówienie składa dopiero „Zamawiam i płacę” na Podsumowaniu.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (step < 3) {
      event.preventDefault()
      return
    }
    void form.handleSubmit(placeOrder)(event)
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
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
            <FormCheckbox<PlaceOrderInput>
              name="invoiceRequired"
              label={t("checkout.fields.invoiceRequired")}
            />
            {invoiceRequired && (
              <>
                <FormTextInput<PlaceOrderInput>
                  name="companyName"
                  label={t("checkout.fields.companyName")}
                  autoComplete="organization"
                />
                <FormTextInput<PlaceOrderInput>
                  name="vatId"
                  label={t("checkout.fields.vatId")}
                  description={t("checkout.fields.vatIdHint")}
                  inputMode="numeric"
                  type="text"
                />
                <FormCheckbox<PlaceOrderInput>
                  name="billingSameAsShipping"
                  label={t("checkout.fields.billingSameAsShipping")}
                />
                {!billingSameAsShipping && (
                  <div
                    role="group"
                    aria-label={t("checkout.fields.invoiceAddress")}
                    className="flex flex-col gap-6"
                  >
                    <FormTextInput<PlaceOrderInput>
                      name="billingAddress.line1"
                      label={t("checkout.fields.line1")}
                      autoComplete="billing address-line1"
                    />
                    <FormTextInput<PlaceOrderInput>
                      name="billingAddress.line2"
                      label={t("checkout.fields.line2")}
                      autoComplete="billing address-line2"
                    />
                    <FormTextInput<PlaceOrderInput>
                      name="billingAddress.postalCode"
                      label={t("checkout.fields.postalCode")}
                      description={t("checkout.fields.postalCodeHint")}
                      autoComplete="billing postal-code"
                      inputMode="numeric"
                      type="text"
                    />
                    <FormTextInput<PlaceOrderInput>
                      name="billingAddress.city"
                      label={t("checkout.fields.city")}
                      autoComplete="billing address-level2"
                    />
                    <p className="text-sm text-muted-foreground">{t("checkout.fields.country")}</p>
                  </div>
                )}
              </>
            )}
          </>
        )}
        {step === 3 && (
          <CheckoutSummary
            cart={cart}
            email={form.getValues("email")}
            address={form.getValues("shippingAddress")}
            invoice={toInvoiceSummary(form.getValues())}
            onEditContact={() => setStep(1)}
            onEditAddress={() => setStep(2)}
            onEditInvoice={() => setStep(2)}
          />
        )}
        {step === 3 && businessError && (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-md border border-destructive/40 p-4 text-sm"
          >
            <p className="flex items-start gap-2 font-medium text-destructive">
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {translate(
                businessError.message,
                businessError.params ?? businessError.fieldErrors?.[0]?.params,
              )}
            </p>
            <Link
              href={ROUTES.CART}
              className="w-fit text-primary underline underline-offset-4 hover:text-primary/80"
            >
              {t("checkout.errors.backToCart")}
            </Link>
          </div>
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
          {step === 3 && (
            <FormSubmitButton
              label={t("checkout.actions.submit")}
              submittingLabel={t("checkout.actions.submitting")}
              pending={redirecting}
              className="mt-0"
            />
          )}
        </div>
      </form>
    </FormProvider>
  )
}
