"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"

import { ROUTES } from "@/lib/routes"
import { cn } from "@/lib/utils"

// Dashboard jest korzeniem panelu, więc pasuje tylko do /admin; pozostałe sekcje obejmują też podstrony.
const LINKS = [
  { href: ROUTES.ADMIN, labelKey: "admin.nav.dashboard", exact: true },
  { href: ROUTES.ADMIN_PRODUCTS, labelKey: "admin.nav.products", exact: false },
  { href: ROUTES.ADMIN_ORDERS, labelKey: "admin.nav.orders", exact: false },
  { href: ROUTES.ADMIN_REVIEWS, labelKey: "admin.nav.reviews", exact: false },
] as const

function isActive(pathname: string | null, href: string, exact: boolean): boolean {
  if (!pathname) return false
  if (pathname === href) return true
  return !exact && pathname.startsWith(`${href}/`)
}

// Nawigacja panelu (R6-R8): od md boczna kolumna, poniżej pozioma belka nad treścią (D10).
export function AdminNav() {
  const pathname = usePathname()
  const t = useTranslations()

  return (
    <nav aria-label={t("admin.nav.label")} className="md:w-52 md:shrink-0">
      <ul className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
        {LINKS.map(({ href, labelKey, exact }) => {
          const active = isActive(pathname, href, exact)
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )}
              >
                {t(labelKey)}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
