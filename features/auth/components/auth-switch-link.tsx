"use client"

import { useTranslations } from "next-intl"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { ROUTES } from "@/lib/routes"

export function AuthSwitchLink() {
  const t = useTranslations()
  const pathname = usePathname()
  const isRegister = pathname?.startsWith(ROUTES.REGISTER) ?? false
  const isForgotPassword = pathname?.startsWith(ROUTES.FORGOT_PASSWORD) ?? false

  const isResetPassword = pathname?.startsWith(ROUTES.RESET_PASSWORD) ?? false

  // Na /forgot-password i /reset-password nie ma pytania — sam link powrotu do logowania.
  if (isForgotPassword || isResetPassword) {
    return (
      <p className="text-center text-sm text-muted-foreground">
        <Link href={ROUTES.LOGIN} className="text-primary underline underline-offset-4">
          {t("auth.forgotPassword.backToLogin")}
        </Link>
      </p>
    )
  }

  const prompt = isRegister ? t("auth.register.haveAccount") : t("auth.login.noAccount")
  const linkText = isRegister ? t("auth.register.signIn") : t("auth.login.createAccount")
  const href = isRegister ? ROUTES.LOGIN : ROUTES.REGISTER

  return (
    <p className="text-center text-sm text-muted-foreground">
      {prompt}{" "}
      <Link href={href} className="text-primary underline underline-offset-4">
        {linkText}
      </Link>
    </p>
  )
}
