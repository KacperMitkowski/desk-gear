"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import { ProductImagePlaceholder } from "@/components/shared/product-image-placeholder"
import { Button } from "@/components/ui/button"
import { removeFromWishlistAction } from "@/features/wishlist/actions/remove-from-wishlist.action"
import { t } from "@/i18n/translate"
import { formatMoney } from "@/lib/money/format"

import type { WishlistEntry } from "../repositories/wishlist.repository"
import { WishlistEmptyState } from "./wishlist-empty-state"

function EntryImage({ entry }: { entry: WishlistEntry }) {
  return (
    <div className="relative size-24 shrink-0 overflow-hidden rounded-lg bg-muted sm:size-28">
      {entry.primaryImage ? (
        <Image
          src={entry.primaryImage.path}
          alt={entry.primaryImage.alt}
          fill
          sizes="112px"
          className="object-cover"
        />
      ) : (
        <ProductImagePlaceholder />
      )}
    </div>
  )
}

// Lista życzeń jako własny układ pozycji (R2, D1), nie siatka kart: zdjęcie, nazwa, cena „od” i „Usuń”. Produkt
// wyłączony zostaje bez ceny i linku, z etykietą „Niedostępny” (R5.1); brak stanu magazynowego nie ma oznaczenia
// (R5.2). Wszystkie pozycje naraz, bez dodawania do koszyka (R3). Pusta lista to stan pusty (R4).
export function WishlistList({ entries }: { entries: WishlistEntry[] }) {
  const [pendingId, setPendingId] = useState<string | null>(null)

  if (entries.length === 0) return <WishlistEmptyState />

  async function onRemove(productId: string) {
    setPendingId(productId)
    try {
      // Nieudane żądanie odrzuca obietnicę akcji zamiast zwrócić ActionResult.
      const result = await removeFromWishlistAction({ productId }).catch(() => null)
      if (result?.status === "success") {
        // Widok odświeża `revalidatePath` w akcji (R9).
        return
      }
      toast.error(result ? t(result.error.message, result.error.params) : t("errors.unexpected"))
    } finally {
      setPendingId(null)
    }
  }

  return (
    <ul aria-label={t("wishlist.page.listLabel")} className="divide-y border-y">
      {entries.map((entry) => (
        <li key={entry.productId} className="flex items-center gap-4 py-4">
          <EntryImage entry={entry} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {entry.available ? (
              <>
                <Link
                  href={`/products/${entry.slug}`}
                  className="line-clamp-2 text-base font-medium leading-6 text-foreground underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {entry.name}
                </Link>
                <p className="text-lg font-semibold text-foreground">
                  {t("products.list.priceFrom", { price: formatMoney(entry.priceFrom) })}
                </p>
              </>
            ) : (
              <>
                <p className="line-clamp-2 text-base font-medium leading-6 text-foreground">
                  {entry.name}
                </p>
                <p className="text-sm font-medium text-muted-foreground">
                  {t("wishlist.page.unavailable")}
                </p>
              </>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={pendingId === entry.productId}
            aria-label={t("wishlist.page.removeLabel", { name: entry.name })}
            onClick={() => onRemove(entry.productId)}
          >
            {t("wishlist.page.remove")}
          </Button>
        </li>
      ))}
    </ul>
  )
}
