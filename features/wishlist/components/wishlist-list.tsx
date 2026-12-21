"use client"

import { useLocale, useTranslations, type TranslationValues } from "next-intl"
import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import { ProductImagePlaceholder } from "@/components/shared/product-image-placeholder"
import { Button } from "@/components/ui/button"
import { removeFromWishlistAction } from "@/features/wishlist/actions/remove-from-wishlist.action"
import type { Locale } from "@/i18n/locale"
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
// (R5.2). Wszystkie pozycje naraz, bez dodawania do koszyka (R3). Pusta lista to stan pusty (R4, R8.3).
// „Usuń” zdejmuje pozycję z widoku od razu, a błąd ją przywraca z toastem (R8, D4).
export function WishlistList({ entries }: { entries: WishlistEntry[] }) {
  const t = useTranslations()
  const locale = useLocale() as Locale
  // Pozycje zdjęte z widoku, których akcja jeszcze trwa albo się udała; po błędzie wracają. Przy sukcesie zostają
  // ukryte, dopóki odświeżenie z R9 nie zwróci listy bez nich.
  const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(new Set())
  // Nowa lista z serwera: id, których już w niej nie ma, przestają być ukryte. Inaczej produkt dodany ponownie
  // (np. w innej karcie) zostałby schowany do przeładowania strony. Id wciąż obecne (usuwanie w toku) zostają.
  const [prevEntries, setPrevEntries] = useState(entries)
  if (entries !== prevEntries) {
    setPrevEntries(entries)
    const present = new Set(entries.map((entry) => entry.productId))
    setHiddenIds((current) => new Set([...current].filter((id) => present.has(id))))
  }
  const visible = entries.filter((entry) => !hiddenIds.has(entry.productId))

  if (visible.length === 0) return <WishlistEmptyState />

  function setHidden(productId: string, hidden: boolean) {
    setHiddenIds((current) => {
      const next = new Set(current)
      if (hidden) next.add(productId)
      else next.delete(productId)
      return next
    })
  }

  async function onRemove(productId: string) {
    setHidden(productId, true)
    // Nieudane żądanie odrzuca obietnicę akcji zamiast zwrócić ActionResult.
    const result = await removeFromWishlistAction({ productId }).catch(() => null)
    if (result?.status === "success") return

    setHidden(productId, false)
    if (!result) {
      toast.error(t("errors.unexpected"))
      return
    }
    toast.error(t(result.error.message, result.error.params as TranslationValues), {
      description: result.error.traceId
        ? t("errors.errorId", { id: result.error.traceId })
        : undefined,
    })
  }

  return (
    <ul aria-label={t("wishlist.page.listLabel")} className="divide-y border-y">
      {visible.map((entry) => (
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
                  {t("products.list.priceFrom", { price: formatMoney(entry.priceFrom, locale) })}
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
