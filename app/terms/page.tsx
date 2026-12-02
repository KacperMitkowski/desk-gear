import type { Metadata } from "next"

import { t } from "@/i18n/translate"

// Kolejność sekcji regulaminu; treść każdej żyje w i18n/pl/common/terms.json (`t()` zwraca tylko stringi).
const SECTIONS = [
  "general",
  "account",
  "orders",
  "payments",
  "delivery",
  "withdrawal",
  "complaints",
  "final",
] as const

export const metadata: Metadata = {
  title: t("terms.metaTitle"),
}

export default function TermsPage() {
  return (
    <article className="mx-auto w-full max-w-3xl px-6 py-12">
      <h1 className="text-3xl font-extrabold tracking-tight">{t("terms.title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("terms.effectiveDate")}</p>

      {SECTIONS.map((section) => (
        <section key={section} className="mt-8">
          <h2 className="text-lg font-semibold">{t(`terms.sections.${section}.title`)}</h2>
          <p className="mt-2 leading-relaxed text-muted-foreground">
            {t(`terms.sections.${section}.body`)}
          </p>
        </section>
      ))}
    </article>
  )
}
