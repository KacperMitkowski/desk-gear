import Link from "next/link"

import { Button } from "@/components/ui/button"
import { t } from "@/i18n/translate"
import { ROUTES } from "@/lib/routes"

export default function ProductNotFound() {
  return (
    <section className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col items-center justify-center gap-5 px-4 py-24 text-center sm:px-6">
      <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("products.detail.notFound.title")}
      </h1>
      <Button asChild>
        <Link href={ROUTES.PRODUCTS}>{t("products.detail.notFound.backToList")}</Link>
      </Button>
    </section>
  )
}
