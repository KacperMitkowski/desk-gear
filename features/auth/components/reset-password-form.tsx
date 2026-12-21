"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { KeyRound } from "lucide-react"
import { useTranslations } from "next-intl"
import { useRouter } from "next/navigation"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { FormPasswordInput } from "@/components/form/form-password-input"
import { FormSubmitButton } from "@/components/form/form-submit-button"
import { resetPasswordAction } from "@/features/auth/actions"
import { AuthSwitchLink } from "@/features/auth/components/auth-switch-link"
import { resetPasswordSchema, type ResetPasswordFormValues } from "@/features/auth/schemas"

export function ResetPasswordForm({ token }: { token: string }) {
  const t = useTranslations()
  const router = useRouter()
  // Token niesie formularz w wartościach, bez pola w UI.
  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onSubmit",
    defaultValues: { token, password: "", confirmPassword: "" },
  })

  async function onSubmit(values: ResetPasswordFormValues) {
    const result = await resetPasswordAction(values)

    if (result.status === "success") {
      toast.success(t("auth.resetPassword.success"))
      router.push(result.data.redirectTo)
      return
    }

    const { error } = result
    switch (error.type) {
      case "validation":
        for (const fieldError of error.fieldErrors ?? []) {
          const path = String(fieldError.path[0]) as keyof ResetPasswordFormValues
          form.setError(path, { message: fieldError.message })
        }
        break
      case "server":
        toast.error(t(error.message), {
          description: error.traceId ? t("errors.errorId", { id: error.traceId }) : undefined,
        })
        break
      default:
        // INVALID_RESET_TOKEN (business): toast, formularz zostaje na ekranie.
        toast.error(t(error.message))
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <FormProvider {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
          <FormPasswordInput<ResetPasswordFormValues>
            name="password"
            label={t("auth.resetPassword.password")}
            placeholder={t("auth.resetPassword.passwordPlaceholder")}
            autoComplete="new-password"
            errorMessages={{
              too_small: t("auth.errors.passwordTooShort"),
              invalid_format: t("auth.errors.passwordComplexity"),
            }}
          />
          <FormPasswordInput<ResetPasswordFormValues>
            name="confirmPassword"
            label={t("auth.resetPassword.confirmPassword")}
            placeholder={t("auth.resetPassword.confirmPasswordPlaceholder")}
            autoComplete="new-password"
            errorMessages={{
              custom: t("auth.errors.passwordMismatch"),
            }}
          />
          <FormSubmitButton
            label={t("auth.resetPassword.submit")}
            submittingLabel={t("auth.resetPassword.submitting")}
            icon={<KeyRound />}
          />
        </form>
      </FormProvider>

      <AuthSwitchLink />
    </div>
  )
}
