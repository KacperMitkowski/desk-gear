import { useTranslations } from "next-intl"
import Link from "next/link"

import { Button } from "@/components/ui/button"

type PaginationProps = {
  page: number
  pageCount: number
  buildHref: (page: number) => string
}

export function Pagination({ page, pageCount, buildHref }: PaginationProps) {
  const t = useTranslations()

  if (pageCount <= 1) return null

  const isFirst = page <= 1
  const isLast = page >= pageCount

  return (
    <nav className="mt-8 flex items-center justify-center gap-4" aria-label={t("pagination.label")}>
      {isFirst ? (
        <Button variant="outline" size="sm" disabled>
          {t("pagination.prev")}
        </Button>
      ) : (
        <Button asChild variant="outline" size="sm">
          <Link href={buildHref(page - 1)}>{t("pagination.prev")}</Link>
        </Button>
      )}
      <span className="text-sm text-muted-foreground">
        {t("pagination.status", { page, pageCount })}
      </span>
      {isLast ? (
        <Button variant="outline" size="sm" disabled>
          {t("pagination.next")}
        </Button>
      ) : (
        <Button asChild variant="outline" size="sm">
          <Link href={buildHref(page + 1)}>{t("pagination.next")}</Link>
        </Button>
      )}
    </nav>
  )
}
