import type { Metadata } from "next"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { t } from "@/i18n/translate"
import { ROUTES } from "@/lib/routes"

export const metadata: Metadata = {
  title: `${t("checkout.placeholder.title")} | DeskGear`,
}

// Placeholder checkoutu (Gate Fazy 1); zastąpi go stepper checkoutu z Fazy 2.
export default function CheckoutPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col items-center gap-6 px-4 py-16 text-center sm:px-6">
      <h1 className="text-2xl font-bold leading-8 tracking-tight">
        {t("checkout.placeholder.title")}
      </h1>
      <p className="text-lg text-muted-foreground">{t("checkout.placeholder.message")}</p>
      <Button asChild size="lg" className="h-11 px-8">
        <Link href={ROUTES.CART}>{t("checkout.placeholder.backToCart")}</Link>
      </Button>
    </div>
  )
}
