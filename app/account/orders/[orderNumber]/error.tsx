"use client"

import { Button } from "@/components/ui/button"
import { t } from "@/i18n/translate"

// Błąd odczytu zamówienia zostaje w sekcji szczegółów, z ponowieniem (R12, D7); nagłówek i menu działają dalej.
export default function AccountOrderDetailsError({
  unstable_retry,
}: {
  error: Error
  unstable_retry: () => void
}) {
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-[1280px] flex-col items-center gap-4 px-6 py-24 text-center"
    >
      <h2 className="text-lg font-semibold">{t("orders.details.error.message")}</h2>
      <Button onClick={() => unstable_retry()} variant="outline">
        {t("orders.details.error.retry")}
      </Button>
    </div>
  )
}
