"use client"

import { useTranslations } from "next-intl"

import { ErrorReport } from "@/components/shared/error-report"
import { Button } from "@/components/ui/button"

// Nieoczekiwany błąd /cart (R26): komunikat ze wspólnych błędów i ponowienie renderowania.
// unstable_retry pobiera od nowa dane serwera (getCart); samo reset() czyści tylko stan granicy błędu.
export default function CartError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  const t = useTranslations()

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col items-center gap-4 px-6 py-24 text-center">
      <h2 className="text-lg font-semibold">{t("errors.unexpected")}</h2>
      <Button onClick={unstable_retry} variant="outline">
        {t("cart.page.retry")}
      </Button>
      <ErrorReport error={error} />
    </div>
  )
}
