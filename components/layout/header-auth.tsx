"use client"

import { useTranslations } from "next-intl"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"

import { UserMenu } from "@/components/layout/user-menu"
import { Button } from "@/components/ui/button"
import type { UserRole } from "@/lib/generated/prisma"
import { ROUTES } from "@/lib/routes"

export function HeaderAuth({ email, role }: { email: string | null; role?: UserRole | null }) {
  const t = useTranslations()
  const pathname = usePathname()
  const query = useSearchParams().toString()

  if (email) {
    return <UserMenu email={email} role={role} />
  }

  const onAuthPage = pathname === ROUTES.LOGIN || pathname === ROUTES.REGISTER
  if (onAuthPage) return null

  // Po zalogowaniu user wraca tam, gdzie był (np. na przefiltrowaną listę).
  const callbackUrl = encodeURIComponent(query ? `${pathname}?${query}` : pathname)

  return (
    <Button asChild size="sm">
      <Link href={`${ROUTES.LOGIN}?callbackUrl=${callbackUrl}`}>{t("nav.login")}</Link>
    </Button>
  )
}
