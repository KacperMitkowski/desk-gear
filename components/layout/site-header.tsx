import { useTranslations } from "next-intl"
import Link from "next/link"

import { HeaderAuth } from "@/components/layout/header-auth"
import { HeaderCart } from "@/components/layout/header-cart"
import { LocaleSwitcher } from "@/components/layout/locale-switcher"
import { ThemeToggle } from "@/components/theme/theme-toggle"
import { getCartContext } from "@/features/cart/context"
import { getCart } from "@/features/cart/services/cart.service"
import { buildProductsQuery } from "@/features/products/filters-url"
import { auth } from "@/lib/auth/auth"
import { reportError } from "@/lib/observability/report-error"

// Header renderuje się w root layoucie, więc błąd odczytu koszyka nie może wywrócić całej strony:
// logujemy go, raportujemy do Sentry i pokazujemy koszyk bez licznika.
async function readItemCount(): Promise<number> {
  try {
    return (await getCart(await getCartContext())).itemCount
  } catch (error) {
    console.error("[site-header] Nie udało się odczytać koszyka", error)
    await reportError(error, { source: "site-header" })
    return 0
  }
}

// Osobny, synchroniczny komponent: `useTranslations` działa w nim i na serwerze, i w teście z providerem.
function SiteNav() {
  const t = useTranslations("layout.nav")

  const nav = [
    { label: t("keyboards"), category: "keyboards" },
    { label: t("audio"), category: "headphones" },
    { label: t("display"), category: "monitors" },
    { label: t("workspace"), category: "desk-accessories" },
  ]

  return (
    <nav className="hidden items-center gap-1 md:flex">
      {nav.map((item) => (
        <Link
          key={item.label}
          href={buildProductsQuery({ category: [item.category] })}
          className="rounded-md px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  )
}

export async function SiteHeader() {
  const session = await auth()
  const itemCount = await readItemCount()

  return (
    <header className="sticky top-0 z-40 border-b bg-muted/80 backdrop-blur dark:bg-card/80">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-2 px-4 sm:gap-8 sm:px-6">
        <Link href="/" className="flex items-baseline gap-2 text-lg font-extrabold tracking-tight">
          <span className="text-primary">▮</span>
          <span>DESKGEAR</span>
          <span className="hidden font-mono text-[0.6875rem] font-normal text-muted-foreground sm:inline">
            / v1
          </span>
        </Link>

        <SiteNav />

        <div className="ml-auto flex items-center gap-2">
          <LocaleSwitcher />
          <ThemeToggle />
          <HeaderCart itemCount={itemCount} />
          <HeaderAuth email={session?.user?.email ?? null} role={session?.user?.role} />
        </div>
      </div>
    </header>
  )
}
