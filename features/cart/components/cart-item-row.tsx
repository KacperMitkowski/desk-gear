"use client"

import { AlertTriangle, Loader2 } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import { useErrorTranslator } from "@/components/form/use-error-translator"
import { ProductImagePlaceholder } from "@/components/shared/product-image-placeholder"
import { Button } from "@/components/ui/button"
import { removeFromCartAction } from "@/features/cart/actions/remove-from-cart.action"
import { updateCartItemAction } from "@/features/cart/actions/update-cart-item.action"
import {
  CartItemQuantity,
  showCartActionError,
} from "@/features/cart/components/cart-item-quantity"
import { formatVariantAttributes } from "@/features/cart/format-variant-attributes"
import type { CartItemView } from "@/features/cart/types"
import type { Locale } from "@/i18n/locale"
import { formatMoney } from "@/lib/money/format"
import { ROUTES } from "@/lib/routes"
import { cn } from "@/lib/utils"

// Pozycja koszyka na /cart (R3): miniatura, nazwa z atrybutami, cena, ilość z kontrolkami (R9), wartość pozycji i „Usuń”.
// W trakcie akcji na pozycji zablokowane są kontrolki ilości i „Usuń”; po odpowiedzi serwer przerysowuje stronę (R14, D9).
// Ilość ponad stan (stan > 0) ostrzega (R12); pozycja niedostępna ma oznaczenie i wyszarzoną wartość (R5, R11).
export function CartItemRow({ item }: { item: CartItemView }) {
  const t = useTranslations()
  const locale = useLocale() as Locale
  const translate = useErrorTranslator()
  const attributes = formatVariantAttributes(item.attributes, translate)
  const overStock = item.available && item.quantity > item.stock
  const [pending, setPending] = useState(false)
  const [removing, setRemoving] = useState(false)

  // true po udanej zmianie (bez toastu, bez aktualizacji optymistycznej); false po błędzie z toastem (R15).
  // Nieudane żądanie odrzuca obietnicę akcji: też false, więc pole wraca do zapisanej ilości (bez ponawiania).
  async function changeQuantity(quantity: number) {
    setPending(true)
    try {
      const result = await updateCartItemAction({ itemId: item.id, quantity })
      if (result.status === "success") return true
      showCartActionError(result.error, translate)
      return false
    } catch {
      toast.error(t("errors.unexpected"))
      return false
    } finally {
      setPending(false)
    }
  }

  // „Usuń” bez potwierdzenia (R20, D8): w trakcie blokuje wszystkie kontrolki pozycji, po sukcesie toast, po błędzie toast z komunikatem (R15).
  async function remove() {
    setPending(true)
    setRemoving(true)
    try {
      const result = await removeFromCartAction({ itemId: item.id })
      if (result.status === "success") toast.success(t("cart.item.removed"))
      else showCartActionError(result.error, translate)
    } catch {
      toast.error(t("errors.unexpected"))
    } finally {
      setRemoving(false)
      setPending(false)
    }
  }

  return (
    <li className="flex gap-4 py-6 sm:gap-6">
      <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-muted sm:size-24">
        {item.image ? (
          <Image
            src={item.image.path}
            alt={item.image.alt}
            fill
            sizes="96px"
            className="object-cover"
          />
        ) : (
          <ProductImagePlaceholder />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:justify-between sm:gap-6">
        <div className="flex min-w-0 flex-col gap-1">
          <Link
            href={`${ROUTES.PRODUCTS}/${item.productSlug}`}
            className="text-base font-medium leading-6 text-foreground underline-offset-4 hover:underline focus-visible:underline"
          >
            {item.productName}
          </Link>
          {attributes && <p className="text-sm leading-5 text-muted-foreground">{attributes}</p>}
          <p className="text-sm leading-5 text-muted-foreground">
            {t("cart.item.unitPriceValue", { price: formatMoney(item.unitPrice, locale) })}
          </p>
          {!item.available && (
            <p className="flex items-center gap-1 text-sm font-medium leading-5 text-destructive">
              <AlertTriangle aria-hidden className="size-4" />
              {t("cart.item.unavailable")}
            </p>
          )}
          {overStock && (
            <p className="flex items-center gap-1 text-sm font-medium leading-5 text-destructive">
              <AlertTriangle aria-hidden className="size-4" />
              {t("cart.item.onlyAvailable", { stock: item.stock })}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:justify-between">
          <CartItemQuantity
            itemId={item.id}
            productName={item.productName}
            quantity={item.quantity}
            stock={item.stock}
            available={item.available}
            pending={pending}
            onChange={changeQuantity}
          />
          <p
            className={cn(
              "text-base font-semibold leading-6",
              item.available ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {formatMoney(item.lineTotal, locale)}
          </p>
          <Button
            type="button"
            variant="ghost"
            className="h-11 cursor-pointer px-3 sm:h-8"
            aria-label={t("cart.item.removeLabel", { name: item.productName })}
            disabled={pending}
            aria-busy={removing}
            onClick={() => void remove()}
          >
            {removing ? <Loader2 aria-hidden className="animate-spin" /> : null}
            {t("cart.item.remove")}
          </Button>
        </div>
      </div>
    </li>
  )
}
