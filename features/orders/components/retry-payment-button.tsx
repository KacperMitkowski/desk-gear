import { Button } from "@/components/ui/button"
import { t } from "@/i18n/translate"

// Przycisk ponownej płatności na stronie płatności (R8.1); numer zamówienia dostaje już teraz, bo ponowną
// sesję Stripe podepnie pod niego akcja z kolejnego zadania (R9).
export function RetryPaymentButton({ orderNumber }: { orderNumber: string }) {
  return (
    <Button type="button" size="lg" className="h-11 px-8" data-order-number={orderNumber}>
      {t("checkout.payment.retry")}
    </Button>
  )
}
