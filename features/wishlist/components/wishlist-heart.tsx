"use client"

import { Heart } from "lucide-react"
import { useTranslations, type TranslationValues } from "next-intl"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { addToWishlistAction } from "@/features/wishlist/actions/add-to-wishlist.action"
import { removeFromWishlistAction } from "@/features/wishlist/actions/remove-from-wishlist.action"
import { cn } from "@/lib/utils"
import { ROUTES } from "@/lib/routes"

type WishlistHeartProps = {
  productId: string
  /** Czy produkt jest już na liście życzeń zalogowanego klienta (R1). */
  initialInWishlist: boolean
  /** Gość nie wywołuje akcji: klik przenosi na logowanie (R9). */
  isAuthenticated: boolean
  /** Pozycjonowanie przez rodzica (PLP: róg obrazka, PDP: obok „Dodaj do koszyka”). */
  className?: string
}

// Serce listy życzeń (R1-R4, R7, R9): stan zmienia się od razu (optymistycznie), przy błędzie wraca,
// a toast pojawia się tylko przy błędzie (D3). Gość po kliknięciu idzie na logowanie i niczego nie dodaje (D4).
export function WishlistHeart({
  productId,
  initialInWishlist,
  isAuthenticated,
  className,
}: WishlistHeartProps) {
  const t = useTranslations()
  const router = useRouter()
  const pathname = usePathname()
  const query = useSearchParams().toString()
  const [inWishlist, setInWishlist] = useState(initialInWishlist)
  // Blokada ponownego kliknięcia w trakcie żądania; ref, bo stan nie zdąży się odświeżyć między kliknięciami.
  const pending = useRef(false)

  async function onClick() {
    if (!isAuthenticated) {
      // Po zalogowaniu klient wraca na tę samą stronę z parametrami.
      const callbackUrl = encodeURIComponent(query ? `${pathname}?${query}` : pathname)
      router.push(`${ROUTES.LOGIN}?callbackUrl=${callbackUrl}`)
      return
    }
    if (pending.current) return
    pending.current = true

    const previous = inWishlist
    setInWishlist(!previous)
    try {
      const action = previous ? removeFromWishlistAction : addToWishlistAction
      // Nieudane żądanie odrzuca obietnicę akcji zamiast zwrócić ActionResult.
      const result = await action({ productId }).catch(() => null)
      if (result?.status === "success") return

      setInWishlist(previous)
      if (!result) {
        toast.error(t("errors.unexpected"))
        return
      }
      toast.error(t(result.error.message, result.error.params as TranslationValues), {
        description: result.error.traceId
          ? t("errors.errorId", { id: result.error.traceId })
          : undefined,
      })
    } finally {
      pending.current = false
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t(inWishlist ? "wishlist.heart.remove" : "wishlist.heart.add")}
      className={cn(
        // Kółko z tłem trzyma kontrast ikony 3:1 na dowolnym zdjęciu (SC 1.4.11); cel dotyku 40px.
        "bg-background/90 text-foreground hover:bg-background focus-visible:ring-ring inline-flex size-10 cursor-pointer items-center justify-center rounded-full shadow-sm transition-colors focus-visible:ring-2 focus-visible:outline-none",
        className,
      )}
    >
      <Heart aria-hidden="true" className={cn("size-5", inWishlist && "fill-current")} />
    </button>
  )
}
