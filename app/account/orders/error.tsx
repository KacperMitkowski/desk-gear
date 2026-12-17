"use client"

import { useTranslations } from "next-intl"

import { ErrorReport } from "@/components/shared/error-report"
import { Button } from "@/components/ui/button"

// Błąd odczytu listy zamówień zostaje w sekcji zamówień, z ponowieniem (R15, D8, D11); nagłówek i menu działają dalej.
export default function AccountOrdersError({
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
      <h2 className="text-lg font-semibold">{t("orders.error.message")}</h2>
      <Button onClick={() => unstable_retry()} variant="outline">
        {t("orders.error.retry")}
      </Button>
      <ErrorReport error={error} />
    </div>
  )
}
