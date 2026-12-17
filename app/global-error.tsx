"use client"

import "./globals.css"

import { NextIntlClientProvider, useTranslations } from "next-intl"

import { ErrorReport } from "@/components/shared/error-report"
import { Button } from "@/components/ui/button"
import { messages } from "@/i18n/messages"

// Strona błędu globalnego nie ma providera ani języka z serwera, więc zawsze mówi po polsku (R11.2, D12):
// własny provider z językiem „pl” i komunikatami PL, tylko tymi namespace'ami, których ekran używa.
const globalErrorMessages = { errors: messages.errors, cart: messages.cart }

// Błąd poza głównym layoutem (R8): ekran zastępuje cały dokument, więc sam renderuje <html> i <body>.
// Layout, ThemeProvider i czcionka nie działają, dlatego motyw jest ustawiony na stałe (klasa dark).
// Zgłoszenie do Sentry i linię z ID błędu zapewnia wspólny ErrorReport.
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  return (
    <html lang="pl" className="dark">
      <body className="flex min-h-screen items-center justify-center bg-background text-foreground antialiased">
        <NextIntlClientProvider locale="pl" messages={globalErrorMessages}>
          <GlobalErrorContent error={error} unstable_retry={unstable_retry} />
        </NextIntlClientProvider>
      </body>
    </html>
  )
}

function GlobalErrorContent({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  const t = useTranslations()

  return (
    <div
      role="alert"
      className="mx-auto flex max-w-[1280px] flex-col items-center gap-4 px-6 py-24 text-center"
    >
      <h2 className="text-lg font-semibold">{t("errors.unexpected")}</h2>
      <ErrorReport error={error} />
      <Button onClick={() => unstable_retry()} variant="outline">
        {t("cart.page.retry")}
      </Button>
    </div>
  )
}
