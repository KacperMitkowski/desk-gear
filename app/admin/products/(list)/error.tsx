"use client"

import { useTranslations } from "next-intl"

import { ErrorReport } from "@/components/shared/error-report"
import { Button } from "@/components/ui/button"

// Błąd odczytu listy produktów zostaje w obszarze /admin/products (list), z ponowieniem (R9); layout i menu panelu działają dalej.
export default function AdminProductsError({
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
      <h2 className="text-lg font-semibold">{t("admin.products.error.message")}</h2>
      <Button onClick={() => unstable_retry()} variant="outline">
        {t("admin.products.error.retry")}
      </Button>
      <ErrorReport error={error} />
    </div>
  )
}
