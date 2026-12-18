"use client"

import { Pagination } from "@/components/shared/pagination"

type AdminPaginationProps = {
  page: number
  pageCount: number
  prevHref: string
  nextHref: string
}

// Paginacja sklepu w panelu: komponent kliencki, więc teksty bierze z polskiego providera panelu, a nie z języka
// żądania (jak w admin-order-sections.tsx). Przez granicę kliencką nie przejdzie funkcja `buildHref`, stąd gotowe adresy.
export function AdminPagination({ page, pageCount, prevHref, nextHref }: AdminPaginationProps) {
  return (
    <Pagination
      page={page}
      pageCount={pageCount}
      buildHref={(target) => (target < page ? prevHref : nextHref)}
    />
  )
}
