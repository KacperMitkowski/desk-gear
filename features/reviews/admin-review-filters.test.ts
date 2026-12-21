import { describe, expect, it } from "vitest"

import { buildAdminReviewsQuery, parseAdminReviewFilters } from "./admin-review-filters"

describe("parseAdminReviewFilters", () => {
  it.each([
    ["visible", { visibility: "visible" }, "visible"],
    ["hidden", { visibility: "hidden" }, "hidden"],
    ["all", { visibility: "all" }, "all"],
    ["nieznana wartość", { visibility: "bogus" }, "all"],
    ["brak parametru", {}, "all"],
  ] as const)("widoczność dla: %s", (_label, raw, expected) => {
    expect(parseAdminReviewFilters(raw).visibility).toBe(expected)
  })
})

describe("buildAdminReviewsQuery", () => {
  it.each([
    ["all", 1, "/admin/reviews"],
    ["visible", 1, "/admin/reviews?visibility=visible"],
    ["hidden", 1, "/admin/reviews?visibility=hidden"],
    ["all", 3, "/admin/reviews?page=3"],
    ["visible", 3, "/admin/reviews?visibility=visible&page=3"],
    ["hidden", 2, "/admin/reviews?visibility=hidden&page=2"],
  ] as const)("widoczność %s i strona %i dają %s", (visibility, page, expected) => {
    expect(buildAdminReviewsQuery({ visibility, page })).toBe(expected)
  })
})
