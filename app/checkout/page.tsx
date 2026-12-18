import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"

import { getCartContext } from "@/features/cart/context"
import { getCart } from "@/features/cart/services/cart.service"
import { CheckoutForm } from "@/features/checkout/components/checkout-form"
import { auth } from "@/lib/auth/auth"
import { ROUTES } from "@/lib/routes"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations()
  return { title: `${t("checkout.page.title")} | DeskGear` }
}

// Kasa (R2, R9): pusty koszyk albo niedostępna pozycja odsyła na /cart (D2); jedna kolumna o szerokości formularzy logowania.
export default async function CheckoutPage() {
  const cart = await getCart(await getCartContext())
  if (cart.items.length === 0 || cart.items.some((item) => !item.available)) {
    redirect(ROUTES.CART)
  }

  const session = await auth()
  const t = await getTranslations()

  return (
    <div className="mx-auto w-full max-w-[520px] px-4 py-8 md:py-12">
      <h1 className="text-2xl font-bold leading-8 tracking-tight">{t("checkout.page.title")}</h1>
      <div className="mt-6">
        <CheckoutForm defaultEmail={session?.user?.email ?? ""} cart={cart} />
      </div>
    </div>
  )
}
