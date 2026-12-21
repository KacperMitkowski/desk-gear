import { beforeEach, describe, expect, it, vi } from "vitest"

// Zewnętrzny świat (baza) mockowany na granicy repozytorium; serwis działa naprawdę.
vi.mock("../repositories/review.repository", () => ({
  countByProduct: vi.fn(),
  findByProduct: vi.fn(),
  findOwnReview: vi.fn(),
  hasDeliveredOrderWithProduct: vi.fn(),
}))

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
