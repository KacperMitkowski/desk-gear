import type { Metadata } from "next"

import { t } from "@/i18n/translate"

// Tytuł karty to sam nagłówek strony (R10), bez dopisku „| DeskGear”.
export const metadata: Metadata = {
  title: t("admin.dashboard.title"),
}

// Dashboard panelu (R10): na razie tylko nagłówek, bez liczb. Dostęp pilnują proxy i layout panelu.
export default function AdminPage() {
  return (
    <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
      {t("admin.dashboard.title")}
    </h1>
  )
}
