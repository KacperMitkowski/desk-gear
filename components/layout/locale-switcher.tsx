"use client"

import { Check } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { usePathname, useRouter } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { type Locale, locales } from "@/i18n/locale"
import { setLocale } from "@/i18n/set-locale.action"
import { ROUTES } from "@/lib/routes"

// Nazwy języków we własnym języku: nie zależą od języka strony, więc nie ma ich w komunikatach.
const LANGUAGE_NAMES: Record<Locale, string> = { pl: "Polski", en: "English" }

function isAdminPath(pathname: string): boolean {
  return pathname === ROUTES.ADMIN || pathname.startsWith(`${ROUTES.ADMIN}/`)
}

// Przełącznik języka sklepu (R4, R5): zapis ciasteczka akcją serwera, potem odświeżenie bieżącej
// strony pod tym samym adresem. Panel admina jest tylko po polsku, więc tam go nie ma (R6).
export function LocaleSwitcher() {
  const t = useTranslations()
  const current = useLocale()
  const pathname = usePathname()
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  if (isAdminPath(pathname)) return null

  // Nazwa obecnego języka w języku strony, żeby zdanie z aria-label czytało się naturalnie ("polski", "English").
  const currentName = new Intl.DisplayNames(current, { type: "language" }).of(current) ?? current

  function choose(next: Locale) {
    startTransition(async () => {
      // Nieudane żądanie (zerwane połączenie, akcja nieznana po wdrożeniu) odrzuca obietnicę; niezłapane
      // w przejściu zastąpiłoby cały sklep ekranem global-error.
      try {
        await setLocale(next)
      } catch {
        toast.error(t("errors.unexpected"))
        return
      }
      router.refresh()
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          disabled={pending}
          aria-label={t("layout.header.localeSwitcher", { language: currentName })}
          className="cursor-pointer font-mono text-xs"
        >
          {current.toUpperCase()}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="min-w-32">
        {locales.map((locale) => (
          <DropdownMenuItem
            key={locale}
            lang={locale}
            aria-current={locale === current ? "true" : undefined}
            onSelect={() => choose(locale)}
          >
            {LANGUAGE_NAMES[locale]}
            {locale === current && <Check className="ml-auto" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
