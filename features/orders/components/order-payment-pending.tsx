"use client"

import { Loader2 } from "lucide-react"
import { useTranslations } from "next-intl"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

const REFRESH_INTERVAL_MS = 2_000
const WAIT_LIMIT_MS = 30_000

// Komunikat strony podziękowania dla zamówienia PENDING (R15-R17): co 2 s odświeża stronę serwerową, by pokazać
// nowy status po webhooku Stripe, a po 30 s przestaje i zastępuje komunikat informacją o e-mailu. Gdy status się
// zmieni, strona przestaje renderować ten komponent (R18), co kasuje timery.
export function OrderPaymentPending() {
  const t = useTranslations()
  const { refresh } = useRouter()
  const [expired, setExpired] = useState(false)

  useEffect(() => {
    const interval = setInterval(() => refresh(), REFRESH_INTERVAL_MS)
    const timeout = setTimeout(() => {
      clearInterval(interval)
      setExpired(true)
    }, WAIT_LIMIT_MS)
    return () => {
      clearInterval(interval)
      clearTimeout(timeout)
    }
  }, [refresh])

  return (
    <p role="status" className="mt-4 flex max-w-[65ch] items-start gap-2 text-base leading-6">
      {expired ? (
        t("checkout.thankYou.paymentStillPending")
      ) : (
        <>
          <Loader2 aria-hidden className="mt-1 size-4 shrink-0 animate-spin" />
          {t("checkout.thankYou.paymentPending")}
        </>
      )}
    </p>
  )
}
