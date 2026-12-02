import { redirect } from "next/navigation"

import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form"
import { auth } from "@/lib/auth/auth"
import { ROUTES } from "@/lib/routes"

export default async function ForgotPasswordPage() {
  const session = await auth()
  if (session?.user) redirect(ROUTES.HOME)

  return <ForgotPasswordForm />
}
