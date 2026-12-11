"use client"

import "./globals.css"

import { ErrorReport } from "@/components/shared/error-report"
import { Button } from "@/components/ui/button"
import { t } from "@/i18n/translate"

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
      </body>
    </html>
  )
}
