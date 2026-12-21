import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"

import { WishlistList } from "@/features/wishlist/components/wishlist-list"
import { getWishlistItems } from "@/features/wishlist/services/wishlist.service"
import { auth } from "@/lib/auth/auth"
import { ROUTES } from "@/lib/routes"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations()
  return { title: `${t("wishlist.page.title")} | DeskGear` }
}

// Lista życzeń zalogowanego klienta (R1-R7): czytana po stronie serwera z serwisu po `userId` z sesji. Dostęp
// zalogowanym pilnuje proxy; brak sesji tu to tylko zabezpieczenie przed odczytem bez właściciela (R6).
export default async function AccountWishlistPage() {
  const t = await getTranslations()
  const userId = (await auth())?.user?.id
  if (!userId) {
    redirect(`${ROUTES.LOGIN}?callbackUrl=${encodeURIComponent(ROUTES.ACCOUNT_WISHLIST)}`)
  }
  const entries = await getWishlistItems(userId)

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("wishlist.page.title")}
      </h1>
      <div className="mt-6">
        <WishlistList entries={entries} />
      </div>
    </div>
  )
}
