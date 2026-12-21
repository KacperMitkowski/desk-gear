import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { renderWithIntl } from "@/tests/intl"

import { AdminPagination } from "./admin-pagination"

describe("AdminPagination", () => {
  it("prowadzi „Poprzednia” i „Następna” pod podane adresy sąsiednich stron", () => {
    renderWithIntl(
      <AdminPagination
        page={2}
        pageCount={3}
        prevHref="/admin/orders?status=PAID"
        nextHref="/admin/orders?status=PAID&page=3"
      />,
    )

    expect(screen.getByRole("link", { name: "Poprzednia" })).toHaveAttribute(
      "href",
      "/admin/orders?status=PAID",
    )
    expect(screen.getByRole("link", { name: "Następna" })).toHaveAttribute(
      "href",
      "/admin/orders?status=PAID&page=3",
    )
  })
})
