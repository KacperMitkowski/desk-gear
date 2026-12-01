import { redirect } from "next/navigation"

import { LoginForm } from "@/features/auth/components/login-form"
import { isSafeRedirectPath } from "@/features/auth/utils"
import { auth } from "@/lib/auth/auth"
import { ROUTES } from "@/lib/routes"
import { AuthCardTabs } from "@/features/auth/components/auth-card-tabs"

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>
}) {
  const { callbackUrl } = await searchParams

  const session = await auth()
  if (session?.user) redirect(isSafeRedirectPath(callbackUrl) ? callbackUrl : ROUTES.HOME)

  return (
    <>
      <AuthCardTabs />
      <LoginForm callbackUrl={callbackUrl} />
    </>
  )
}
