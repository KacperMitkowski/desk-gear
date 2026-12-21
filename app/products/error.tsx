"use client"

import { useTranslations } from "next-intl"

import { ErrorReport } from "@/components/shared/error-report"
import { Button } from "@/components/ui/button"

export default function ProductsError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const t = useTranslations()

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col items-center gap-4 px-6 py-24 text-center">
      <h2 className="text-lg font-semibold">{t("errors.unexpected")}</h2>
      <Button onClick={reset} variant="outline">
        {t("products.list.retry")}
      </Button>
      <ErrorReport error={error} />
    </div>
  )
}
