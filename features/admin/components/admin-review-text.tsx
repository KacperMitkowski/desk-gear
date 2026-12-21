"use client"

import { useId, useState } from "react"
import { useTranslations } from "next-intl"

// Treść opinii w tabeli admina: przycięta do 3 linii, a „Pokaż całość” rozwija ją w miejscu (R7, D5). Po rozwinięciu
// przycisk znika, nie ma zwijania. Komponent kliencki: `useTranslations` bierze polski provider z app/admin/layout.tsx,
// a nie język żądania.
export function AdminReviewText({ text }: { text: string }) {
  const t = useTranslations()
  const [expanded, setExpanded] = useState(false)
  const textId = useId()

  return (
    <>
      <p
        id={textId}
        className={`whitespace-pre-line break-words${expanded ? "" : " line-clamp-3"}`}
      >
        {text}
      </p>
      {!expanded && (
        <button
          type="button"
          aria-expanded={false}
          aria-controls={textId}
          onClick={() => setExpanded(true)}
          className="mt-1 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t("admin.reviews.showMore")}
        </button>
      )}
    </>
  )
}
