"use client"

import * as Sentry from "@sentry/nextjs"
import { useEffect } from "react"

import { t } from "@/i18n/translate"

type ErrorReportProps = {
  error: Error & { digest?: string }
}

// Zgłasza błąd ekranu błędu do Sentry (tag `digest` łączy zdarzenie z serwerowym, bez użytkownika)
// i pokazuje klientowi ID błędu, o ile błąd ma digest.
export function ErrorReport({ error }: ErrorReportProps) {
  const digest = error.digest

  useEffect(() => {
    Sentry.captureException(error, digest ? { tags: { digest } } : undefined)
  }, [error, digest])

  if (!digest) return null

  return <p className="text-sm text-muted-foreground">{t("errors.errorId", { id: digest })}</p>
}
