import { Heart } from "lucide-react"
import { useTranslations } from "next-intl"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { ROUTES } from "@/lib/routes"

// Stan pusty listy życzeń (R4): wzorowany na pustym stanie historii zamówień, z ikoną serca jak na karcie produktu.
export function WishlistEmptyState() {
  const t = useTranslations()

  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 px-6 py-16 text-center">
      <div
        className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"
        aria-hidden="true"
      >
        <Heart className="size-6" />
      </div>
      <h2 className="mt-5 text-lg font-semibold text-foreground">{t("wishlist.empty.title")}</h2>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        {t("wishlist.empty.description")}
      </p>
      <Button asChild className="mt-6">
        <Link href={ROUTES.PRODUCTS}>{t("wishlist.empty.action")}</Link>
      </Button>
    </div>
  )
}
