"use client"

import { ShoppingCart } from "lucide-react"
import { useTranslations } from "next-intl"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { Button } from "@/components/ui/button"
import { ROUTES } from "@/lib/routes"

const MAX_BADGE_COUNT = 99

// itemCount liczy serwerowy SiteHeader (R7, R22); tu tylko prezentacja.
export function HeaderCart({ itemCount }: { itemCount: number }) {
  const t = useTranslations()
  const pathname = usePathname()

  const onAuthPage = pathname === ROUTES.LOGIN || pathname === ROUTES.REGISTER
  if (onAuthPage) return null

  const badge = itemCount > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : String(itemCount)

  return (
    <Button
      asChild
      variant="ghost"
      size="icon"
      className="relative"
      aria-label={t("layout.header.cartWithCount", { count: itemCount })}
    >
      <Link href={ROUTES.CART}>
        <ShoppingCart />
        {itemCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.625rem] leading-none font-semibold text-primary-foreground"
          >
            {badge}
          </span>
        )}
      </Link>
    </Button>
  )
}
