"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Mail } from "lucide-react"
import { useTranslations } from "next-intl"
import Link from "next/link"
import { useState } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { FormSubmitButton } from "@/components/form/form-submit-button"
import { FormTextInput } from "@/components/form/form-text-input"
import { requestPasswordResetAction } from "@/features/auth/actions"
import { AuthSwitchLink } from "@/features/auth/components/auth-switch-link"
import { forgotPasswordSchema, type ForgotPasswordFormValues } from "@/features/auth/schemas"
import { ROUTES } from "@/lib/routes"

export function ForgotPasswordForm() {
  const t = useTranslations()
  // Po udanym wysłaniu formularz znika, a karta pokazuje potwierdzenie z wpisanym adresem.
  const [sentEmail, setSentEmail] = useState<string | null>(null)
  const form = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: "onSubmit",
    defaultValues: { email: "" },
  })

  async function onSubmit(values: ForgotPasswordFormValues) {
    const result = await requestPasswordResetAction(values)

    if (result.status === "success") {
      setSentEmail(values.email)
      return
    }

    const { error } = result
    if (error.type === "validation") {
      for (const fieldError of error.fieldErrors ?? []) {
        const path = String(fieldError.path[0]) as keyof ForgotPasswordFormValues
        form.setError(path, { message: fieldError.message })
      }
      return
    }

    toast.error(t(error.message), {
      description: error.traceId ? t("errors.errorId", { id: error.traceId }) : undefined,
    })
  }

  if (sentEmail !== null) {
    return (
      <div className="flex flex-col gap-5">
        <p role="status" className="text-sm">
          {t("auth.forgotPassword.sent", { email: sentEmail })}
        </p>
        <p className="text-center text-sm">
          <Link href={ROUTES.LOGIN} className="text-primary underline underline-offset-4">
            {t("auth.forgotPassword.backToLogin")}
          </Link>
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <FormProvider {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
          <FormTextInput<ForgotPasswordFormValues>
            name="email"
            type="email"
            label={t("auth.forgotPassword.email")}
            placeholder={t("auth.forgotPassword.emailPlaceholder")}
            autoComplete="email"
            errorMessages={{
              invalid_format: t("auth.errors.email"),
              invalid_type: t("auth.errors.emailRequired"),
            }}
          />
          <FormSubmitButton
            label={t("auth.forgotPassword.submit")}
            submittingLabel={t("auth.forgotPassword.submitting")}
            icon={<Mail />}
          />
        </form>
      </FormProvider>

      <AuthSwitchLink />
    </div>
  )
}
