"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, MessageSquarePlus, Save, Star } from "lucide-react"
import { useTranslations } from "next-intl"
import { useEffect, useState } from "react"
import { FormProvider, useController, useForm, type Resolver } from "react-hook-form"

import { FormSubmitButton } from "@/components/form/form-submit-button"
import { FormTextarea } from "@/components/form/form-textarea"
import { useErrorTranslator } from "@/components/form/use-error-translator"
import { Button } from "@/components/ui/button"
import type { ApiErrorResponse } from "@/lib/actions/action-result"
import { cn } from "@/lib/utils"
import { resolveErrorMessage } from "@/lib/validation/resolve-error-message"

import { createReviewAction } from "../actions/create-review.action"
import { updateReviewAction } from "../actions/update-review.action"
import { REVIEW_RATING_MAX, REVIEW_RATING_MIN } from "../constants"
import { reviewFormSchema } from "../schemas"

type ReviewFormValues = { rating: number | undefined; text: string }

const FIELDS = ["rating", "text"] as const
const RATINGS = Array.from(
  { length: REVIEW_RATING_MAX - REVIEW_RATING_MIN + 1 },
  (_, index) => REVIEW_RATING_MIN + index,
)

type ReviewFormProps = {
  productSlug: string
  // Obecna opinia autora: z nią formularz jest w trybie edycji (R3), bez niej to nowa opinia.
  review?: { rating: number; text: string }
  // Tryb edycji: zapis się udał (R4) albo autor wycofał się przyciskiem „Anuluj” (R5).
  onSaved?: () => void
  onCancel?: () => void
}

// Formularz opinii: nowej dla uprawnionego użytkownika bez opinii (R7.1, R3-R5) albo edycji własnej opinii w bloku
// „Twoja opinia” (R3 edycji): ocena 1-5 gwiazdkami i tekst. Walidacja przy wysłaniu, potem przy każdej zmianie pola
// z błędem. Błędy pól (z przeglądarki i z serwera) stoją przy polach, odrzucenie przez serwer (R9, R10, R14) nad
// przyciskiem; wpisane dane zostają. Po zapisie akcja odświeża stronę produktu: nowa opinia zastępuje formularz
// blokiem „Twoja opinia” (R8, D9), a edycja zgłasza zapis, żeby blok znów pokazał opinię (R4).
export function ReviewForm({ productSlug, review, onSaved, onCancel }: ReviewFormProps) {
  const isEdit = review !== undefined
  const t = useTranslations("reviews.form")
  const translate = useErrorTranslator()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewFormSchema) as Resolver<ReviewFormValues>,
    mode: "onSubmit",
    defaultValues: { rating: review?.rating, text: review?.text ?? "" },
  })

  // Po „Edytuj” fokus przechodzi do pola tekstu, żeby czytnik ekranu i klawiatura trafiły w formularz.
  const { setFocus } = form
  useEffect(() => {
    if (isEdit) setFocus("text")
  }, [isEdit, setFocus])

  function showActionError(error: ApiErrorResponse) {
    const fieldErrors = (error.fieldErrors ?? []).filter((fieldError) =>
      FIELDS.includes(fieldError.path[0] as (typeof FIELDS)[number]),
    )
    if (error.type === "validation" && fieldErrors.length > 0) {
      for (const fieldError of fieldErrors) {
        form.setError(fieldError.path[0] as (typeof FIELDS)[number], {
          message: fieldError.message,
        })
      }
      return
    }
    const message = translate(error.message, error.params)
    setFormError(
      error.type === "server" && error.traceId
        ? `${message} ${translate("errors.errorId", { id: error.traceId })}`
        : message,
    )
  }

  async function onSubmit(values: ReviewFormValues) {
    setFormError(null)
    // Nieudane żądanie odrzuca obietnicę akcji zamiast zwrócić ActionResult.
    const submit = isEdit ? updateReviewAction : createReviewAction
    const result = await submit({
      productSlug,
      rating: values.rating as number,
      text: values.text,
    }).catch(() => null)
    if (!result) {
      setFormError(translate("errors.unexpected"))
      return
    }
    if (result.status === "error") showActionError(result.error)
    else onSaved?.()
  }

  const formElement = (
    <FormProvider {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className={cn("flex max-w-2xl flex-col gap-6", !isEdit && "mt-4")}
      >
        <RatingPicker />
        <FormTextarea<ReviewFormValues>
          name="text"
          label={t("text")}
          description={t("textHint")}
          placeholder={t("textPlaceholder")}
          required
          rows={5}
          className="min-h-32 text-base md:text-base"
          errorMessages={{
            invalid_type: t("errors.textTooShort"),
            too_small: t("errors.textTooShort"),
            too_big: t("errors.textTooLong"),
          }}
        />
        {formError && (
          <p
            role="alert"
            className="flex items-start gap-2 text-sm font-medium leading-5 text-destructive"
          >
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {formError}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <FormSubmitButton
            label={isEdit ? t("save") : t("submit")}
            submittingLabel={isEdit ? t("saving") : t("submitting")}
            icon={isEdit ? <Save aria-hidden /> : <MessageSquarePlus aria-hidden />}
            className="mt-0"
          />
          {isEdit && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              // W trakcie zapisu „Anuluj” jest zablokowane: spóźniony sukces zamknąłby nową sesję edycji.
              disabled={form.formState.isSubmitting}
              onClick={onCancel}
            >
              {t("cancel")}
            </Button>
          )}
        </div>
      </form>
    </FormProvider>
  )

  // Edycja siedzi w bloku „Twoja opinia”, który ma własną ramkę i nagłówek.
  if (isEdit) return formElement
  return (
    <div className="mt-6 rounded-xl border bg-card p-6 text-card-foreground">
      <h3 className="text-base font-semibold leading-6">{t("title")}</h3>
      {formElement}
    </div>
  )
}

// Wybór oceny (R3): pięć natywnych przycisków radio (strzałki zmieniają ocenę) ukrytych za gwiazdkami. Każdy ma
// nazwę „4 z 5”, a wybrana ocena stoi też tekstem obok gwiazdek, więc nie zależy od samego koloru.
function RatingPicker() {
  const t = useTranslations("reviews.form")
  const translate = useErrorTranslator()
  const { field, fieldState } = useController<ReviewFormValues, "rating">({ name: "rating" })
  const error = fieldState.error
  const errorMessage = error
    ? resolveErrorMessage(
        error.message ?? "",
        "number",
        Object.fromEntries(
          ["invalid_type", "too_small", "too_big"].map((code) => [
            code,
            t("errors.ratingRequired"),
          ]),
        ),
        translate,
      )
    : undefined

  return (
    <fieldset aria-describedby={error ? "rating-error" : undefined}>
      <legend className="text-sm font-medium leading-none">
        {t("rating")}
        <span aria-hidden className="ml-1 text-destructive">
          *
        </span>
      </legend>
      <div className="mt-1.5 flex items-center gap-3">
        <div className="flex">
          {RATINGS.map((value) => (
            <label
              key={value}
              className="cursor-pointer rounded-md p-2 transition-colors hover:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
            >
              <input
                type="radio"
                name={field.name}
                value={value}
                checked={field.value === value}
                onChange={() => field.onChange(value)}
                onBlur={field.onBlur}
                ref={value === RATINGS[0] ? field.ref : undefined}
                className="sr-only"
              />
              <Star
                aria-hidden
                className={cn(
                  "size-6",
                  field.value !== undefined && value <= field.value
                    ? "fill-primary text-primary"
                    : "text-muted-foreground",
                )}
              />
              <span className="sr-only">{t("ratingOption", { rating: value })}</span>
            </label>
          ))}
        </div>
        {field.value !== undefined && (
          <span className="text-sm leading-5 tabular-nums" aria-hidden>
            {t("ratingOption", { rating: field.value })}
          </span>
        )}
      </div>
      {errorMessage && (
        <p
          id="rating-error"
          role="alert"
          className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-destructive"
        >
          <CircleAlert aria-hidden className="size-4 shrink-0" />
          {errorMessage}
        </p>
      )}
    </fieldset>
  )
}
