import type { Metadata } from "next"
import Link from "next/link"
import { getLocale, getTranslations } from "next-intl/server"

import { Button } from "@/components/ui/button"
import { getCartContext } from "@/features/cart/context"
import { CartItemRow } from "@/features/cart/components/cart-item-row"
import { getCart } from "@/features/cart/services/cart.service"
import type { Locale } from "@/i18n/locale"
import { formatMoney } from "@/lib/money/format"
import { ROUTES } from "@/lib/routes"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations()
  return { title: `${t("cart.page.title")} | DeskGear` }
}

// Koszyk czytany po stronie serwera wprost z serwisu, bez Server Action (R1); dostępny dla gościa i zalogowanego.
// Bez widoku ładowania (R26, D12). „Do kasy” (R1) jest linkiem do checkoutu tylko wtedy, gdy każda pozycja jest dostępna;
// przy choć jednej niedostępnej jest nieaktywnym przyciskiem z opisem, że trzeba usunąć niedostępne produkty.
export default async function CartPage() {
  const t = await getTranslations()
  const locale = (await getLocale()) as Locale
  const cart = await getCart(await getCartContext())
  const canCheckout = cart.items.every((item) => item.available)

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <h1 className="text-2xl font-bold leading-8 tracking-tight">{t("cart.page.title")}</h1>

      {cart.items.length === 0 ? (
        <div className="flex flex-col items-center gap-6 py-16 text-center">
          <p className="text-lg font-semibold">{t("cart.page.empty.title")}</p>
          <Button asChild size="lg" className="h-11 px-8">
            <Link href={ROUTES.PRODUCTS}>{t("cart.page.empty.browseProducts")}</Link>
          </Button>
        </div>
      ) : (
        <>
          <ul className="mt-6 divide-y border-y">
            {cart.items.map((item) => (
              <CartItemRow key={item.id} item={item} />
            ))}
          </ul>
          <p className="mt-6 text-right text-xl font-semibold leading-7">
            {t("cart.page.total", { total: formatMoney(cart.total, locale) })}
          </p>
          <div className="mt-6 flex flex-col items-end gap-2">
            {canCheckout ? (
              <Button asChild size="lg" className="h-11 px-8">
                <Link href={ROUTES.CHECKOUT}>{t("cart.page.checkout")}</Link>
              </Button>
            ) : (
              <>
                <Button
                  size="lg"
                  className="h-11 px-8"
                  disabled
                  aria-describedby="checkout-unavailable"
                >
                  {t("cart.page.checkout")}
                </Button>
                <p id="checkout-unavailable" className="text-sm text-muted-foreground">
                  {t("cart.page.checkoutUnavailable")}
                </p>
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}
