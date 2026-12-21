import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { NextIntlClientProvider } from "next-intl"

import { AdminNav } from "@/features/admin/components/admin-nav"
import { isSafeRedirectPath } from "@/features/auth/utils"
import { messages } from "@/i18n/messages"
import { createLocaleTranslator } from "@/i18n/translator"
import { auth } from "@/lib/auth/auth"
import { ROUTES } from "@/lib/routes"

// Nagłówek x-admin-path ustawia proxy (lib/auth/auth.config.ts), ale layout nie ufa mu ślepo: przyjmuje tylko
// względną ścieżkę panelu (/admin, /admin/..., /admin?...), która przechodzi isSafeRedirectPath; inaczej /admin.
function adminCallbackPath(requested: string | null): string {
  if (!requested) return ROUTES.ADMIN
  const isAdminPath =
    requested === ROUTES.ADMIN ||
    requested.startsWith(`${ROUTES.ADMIN}/`) ||
    requested.startsWith(`${ROUTES.ADMIN}?`)
  return isAdminPath && isSafeRedirectPath(requested) ? requested : ROUTES.ADMIN
}

// Opis panelu zawsze po polsku (R10, D3), także przy języku żądania „en”: nadpisuje opis głównego layoutu.
// Tytułu nie ustawia, więc tytuły stron panelu zostają jak dziś.
export function generateMetadata(): Metadata {
  return { description: createLocaleTranslator("pl")("layout.metaDescription") }
}

// Drugie sprawdzenie dostępu na serwerze (R4, D1), niezależne od proxy: sesja bez id użytkownika idzie na
// logowanie, rola inna niż ADMIN dostaje 404, admin widzi panel pod nagłówkiem i stopką sklepu.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user?.id) {
    const requested = (await headers()).get("x-admin-path")
    redirect(`${ROUTES.LOGIN}?callbackUrl=${encodeURIComponent(adminCallbackPath(requested))}`)
  }
  // Nie-admin dostaje globalne 404 (nie 403), jak w proxy: nie zdradzamy istnienia panelu.
  if (session.user.role !== "ADMIN") notFound()

  // Panel zostaje tylko po polsku (D2): własny provider z językiem „pl” przesłania język sklepu z ciasteczka,
  // więc komponenty klienckie panelu i jego strony błędów czytają komunikaty PL także przy ciasteczku „en”.
  // Kontener ma lang="pl" (R5): czytnik ekranu czyta polski panel po polsku, a <html lang> zostaje w języku żądania.
  return (
    <NextIntlClientProvider locale="pl" messages={messages}>
      <div
        lang="pl"
        className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:gap-8 md:py-12"
      >
        <AdminNav />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </NextIntlClientProvider>
  )
}
