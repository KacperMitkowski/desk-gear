import Link from "next/link"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"

import { Button } from "@/components/ui/button"
import { AuthSwitchLink } from "@/features/auth/components/auth-switch-link"
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form"
import { isResetTokenValid } from "@/features/auth/services/reset-password.service"
import { auth } from "@/lib/auth/auth"
import { ROUTES } from "@/lib/routes"
import { firstValue, type SearchParams } from "@/lib/url/search-params"

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const token = firstValue((await searchParams).token)

  const session = await auth()
  if (session?.user) redirect(ROUTES.HOME)

  // Brak tokenu, nieznany, wygasły i zużyty wyglądają tak samo — jeden ekran bez rozróżnienia przyczyny.
  if (!token || !(await isResetTokenValid(token))) {
    const t = await getTranslations()
    return (
      <div className="flex flex-col gap-6">
        <p role="alert" className="text-center text-sm">
          {t("auth.resetPassword.invalidLink")}
        </p>
        <Button asChild size="lg" className="w-full">
          <Link href={ROUTES.FORGOT_PASSWORD}>{t("auth.resetPassword.requestNewLink")}</Link>
        </Button>
        <AuthSwitchLink />
      </div>
    )
  }

  return <ResetPasswordForm token={token} />
}
