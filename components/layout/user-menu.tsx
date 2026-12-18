"use client"

import { Heart, LayoutDashboard, LogOut, Package, User } from "lucide-react"
import { useTranslations } from "next-intl"
import Link from "next/link"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { logoutAction } from "@/features/auth/actions"
import type { UserRole } from "@/lib/generated/prisma"
import { ROUTES } from "@/lib/routes"

export function UserMenu({ email, role }: { email: string; role?: UserRole | null }) {
  const t = useTranslations()
  const initial = email.charAt(0).toUpperCase()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("nav.menuLabel")}
          className="flex size-9 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          {initial}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel className="truncate font-medium">{email}</DropdownMenuLabel>
        <DropdownMenuSeparator />

        {/* Wyłączone do czasu powstania strony profilu. */}
        <DropdownMenuItem disabled>
          <User />
          {t("nav.profile")}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={ROUTES.ACCOUNT_ORDERS}>
            <Package />
            {t("nav.orders")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={ROUTES.ACCOUNT_WISHLIST}>
            <Heart />
            {t("nav.wishlist")}
          </Link>
        </DropdownMenuItem>
        {role === "ADMIN" && (
          <DropdownMenuItem asChild>
            <Link href={ROUTES.ADMIN}>
              <LayoutDashboard />
              {t("nav.dashboard")}
            </Link>
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />

        <form action={logoutAction}>
          <DropdownMenuItem variant="destructive" asChild>
            <button type="submit" className="w-full">
              <LogOut />
              {t("auth.account.signOut")}
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
