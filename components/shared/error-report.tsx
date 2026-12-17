"use client"

import * as Sentry from "@sentry/nextjs"
import { useTranslations } from "next-intl"
import { useEffect } from "react"

type ErrorReportProps = {
  error: Error & { digest?: string }
}

// Zgłasza błąd ekranu błędu do Sentry (tag `digest` łączy zdarzenie z serwerowym, bez użytkownika)
// i pokazuje klientowi ID błędu, o ile błąd ma digest.
export function ErrorReport({ error }: ErrorReportProps) {
  const t = useTranslations()
  const digest = error.digest

  useEffect(() => {
    Sentry.captureException(error, digest ? { tags: { digest } } : undefined)
  }, [error, digest])

  if (!digest) return null

  return <p className="text-sm text-muted-foreground">{t("errors.errorId", { id: digest })}</p>
}
