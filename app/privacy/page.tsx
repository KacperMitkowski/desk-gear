import type { Metadata } from "next"

import { getTranslations } from "next-intl/server"

// Kolejność sekcji polityki prywatności; treść każdej żyje w i18n/pl/common/privacy.json (`t()` zwraca tylko stringi).
const SECTIONS = [
  "controller",
  "scope",
  "purposes",
  "recipients",
  "retention",
  "rights",
  "cookies",
  "changes",
] as const

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations()
  return { title: t("privacy.metaTitle") }
}

export default async function PrivacyPage() {
  const t = await getTranslations()

  return (
    <article className="mx-auto w-full max-w-3xl px-6 py-12">
      <h1 className="text-3xl font-extrabold tracking-tight">{t("privacy.title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("privacy.effectiveDate")}</p>

      {SECTIONS.map((section) => (
        <section key={section} className="mt-8">
          <h2 className="text-lg font-semibold">{t(`privacy.sections.${section}.title`)}</h2>
          <p className="mt-2 leading-relaxed text-muted-foreground">
            {t(`privacy.sections.${section}.body`)}
          </p>
        </section>
      ))}
    </article>
  )
}
