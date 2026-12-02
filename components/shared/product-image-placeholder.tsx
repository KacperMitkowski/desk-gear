import { ImageOff } from "lucide-react"

import { t } from "@/i18n/translate"

export function ProductImagePlaceholder() {
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground"
      role="img"
      aria-label={t("products.list.imagePlaceholder")}
    >
      <ImageOff className="size-8" />
    </div>
  )
}
