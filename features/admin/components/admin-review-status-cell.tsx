import { createLocaleTranslator } from "@/i18n/translator"
import { formatDateTime } from "@/lib/date/format"

// Panel jest po polsku bez względu na język żądania (D2): tłumacz z jawnym językiem.
const t = createLocaleTranslator("pl")

// Komórka statusu opinii na liście admina (R5, D8): obie wartości mają etykietę, ukryta podaje pod nią datę i godzinę
// ukrycia w czasie Europe/Warsaw. Stan niesie tekst, nie sam kolor.
export function AdminReviewStatusCell({ hiddenAt }: { hiddenAt: Date | null }) {
  if (!hiddenAt) return <>{t("admin.reviews.statuses.visible")}</>
  return (
    <>
      <span className="block font-medium">{t("admin.reviews.statuses.hidden")}</span>
      <span className="block text-sm leading-5 text-muted-foreground tabular-nums">
        {t("admin.reviews.statuses.hiddenSince", { date: formatDateTime(hiddenAt, "pl") })}
      </span>
    </>
  )
}
