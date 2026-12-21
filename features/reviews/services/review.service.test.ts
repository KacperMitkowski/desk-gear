import { beforeEach, describe, expect, it, vi } from "vitest"

// Zewnętrzny świat (baza) mockowany na granicy repozytorium; serwis działa naprawdę.
vi.mock("../repositories/review.repository", () => ({
  countByProduct: vi.fn(),
  findByProduct: vi.fn(),
  findOwnReview: vi.fn(),
  hasDeliveredOrderWithProduct: vi.fn(),
}))

import { REVIEWS_PAGE_SIZE } from "../constants"
import {
  countByProduct,
  findByProduct,
  findOwnReview,
  hasDeliveredOrderWithProduct,
  type ReviewListItem,
} from "../repositories/review.repository"
import { getReviewsSectionData } from "./review.service"

const mockEligible = vi.mocked(hasDeliveredOrderWithProduct)
const mockOwnReview = vi.mocked(findOwnReview)

const OWN_REVIEW: ReviewListItem = {
  id: "r-own",
  rating: 4,
  text: "Moja opinia.",
  createdAt: new Date("2026-03-05T10:00:00Z"),
}

beforeEach(() => {
  vi.mocked(countByProduct).mockReset().mockResolvedValue(0)
  vi.mocked(findByProduct).mockReset().mockResolvedValue([])
  mockEligible.mockReset().mockResolvedValue(false)
  mockOwnReview.mockReset().mockResolvedValue(null)
})

describe("getReviewsSectionData: stan widza", () => {
  it("dla gościa zwraca stan guest bez pytania o uprawnienie i o własną opinię", async () => {
    const data = await getReviewsSectionData("p-1", undefined, null)

    expect(data.viewer).toEqual({ status: "guest" })
    expect(mockEligible).not.toHaveBeenCalled()
    expect(mockOwnReview).not.toHaveBeenCalled()
  })

  it.each([
    ["CUSTOMER", true, "eligible"],
    ["CUSTOMER", false, "not-eligible"],
    ["ADMIN", true, "eligible"],
    ["ADMIN", false, "not-eligible"],
  ] as const)(
    "użytkownik %s, gdy zapytanie o uprawnienie daje %s, ma stan %s",
    async (role, eligible, status) => {
      mockEligible.mockResolvedValue(eligible)

      const data = await getReviewsSectionData("p-1", undefined, { id: "u-1", role })

      expect(data.viewer).toEqual({ status })
      expect(mockEligible).toHaveBeenCalledWith("u-1", "p-1")
    },
  )

  it("użytkownik z opinią ma stan has-review z tą opinią, także bez dostarczonego zamówienia", async () => {
    mockOwnReview.mockResolvedValue(OWN_REVIEW)
    mockEligible.mockResolvedValue(false)

    const data = await getReviewsSectionData("p-1", undefined, { id: "u-1", role: "CUSTOMER" })

    expect(data.viewer).toEqual({ status: "has-review", review: OWN_REVIEW })
    expect(mockOwnReview).toHaveBeenCalledWith("u-1", "p-1")
  })
})

describe("getReviewsSectionData: strona listy", () => {
  it.each(["abc", "0", "-1", "1.5", ""])(
    "błędna wartość strony %j daje stronę 1 (R12.1)",
    async (rawPage) => {
      vi.mocked(countByProduct).mockResolvedValue(13)

      const data = await getReviewsSectionData("p-1", rawPage, null)

      expect(data).toMatchObject({ page: 1, pageCount: 2 })
      expect(findByProduct).toHaveBeenCalledWith("p-1", {
        skip: 0,
        take: REVIEWS_PAGE_SIZE,
        excludeUserId: undefined,
      })
    },
  )

  it("strona za ostatnią zamienia się na ostatnią (R12.2)", async () => {
    vi.mocked(countByProduct).mockResolvedValue(13)

    const data = await getReviewsSectionData("p-1", "99", null)

    expect(data).toMatchObject({ page: 2, pageCount: 2 })
    expect(findByProduct).toHaveBeenCalledWith("p-1", {
      skip: REVIEWS_PAGE_SIZE,
      take: REVIEWS_PAGE_SIZE,
      excludeUserId: undefined,
    })
  })

  it("produkt bez opinii ma pustą stronę 1 z 1 (R12.3)", async () => {
    const data = await getReviewsSectionData("p-1", undefined, null)

    expect(data).toEqual({
      items: [],
      total: 0,
      page: 1,
      pageCount: 1,
      viewer: { status: "guest" },
    })
  })
})
