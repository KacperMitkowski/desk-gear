import { useTranslations } from "next-intl"
import Link from "next/link"

// Stopka sklepu z dummy contentem (puste linki) — profesjonalny wygląd e-commerce.
export function SiteFooter() {
  const t = useTranslations("layout.footer")
  const year = new Date().getFullYear()

  const columns = [
    {
      title: t("shop"),
      links: [t("links.keyboards"), t("links.audio"), t("links.displays"), t("links.workspace")],
    },
    {
      title: t("company"),
      links: [t("links.about"), t("links.careers"), t("links.blog"), t("links.press")],
    },
    {
      title: t("support"),
      links: [t("links.help"), t("links.shipping"), t("links.returns"), t("links.contact")],
    },
  ]

  return (
    <footer className="border-t bg-muted dark:bg-card">
      <div className="mx-auto max-w-7xl p-6 pb-3">
        <div className="grid gap-8 md:grid-cols-4">
          <div>
            <Link
              href="/"
              className="flex items-baseline gap-2 text-lg font-extrabold tracking-tight"
            >
              <span className="text-primary">▮</span>
              <span>DESKGEAR</span>
            </Link>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">{t("tagline")}</p>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="text-sm font-semibold">{col.title}</h3>
              <ul className="mt-3 space-y-2">
                {col.links.map((link) => (
                  <li key={link}>
                    <Link
                      href="#"
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-6 border-t pt-3 text-center text-xs text-muted-foreground">
          © {year} DeskGear. {t("rights")}
        </div>
      </div>
    </footer>
  )
}
