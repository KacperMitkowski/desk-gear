import { beforeEach, describe, expect, it, vi } from "vitest"

// Zewnętrzny świat (baza) mockowany na granicy repozytorium; serwis działa naprawdę.
vi.mock("../repositories/review.repository", () => ({
  deleteOwnReview: vi.fn(),
  countByProduct: vi.fn(),
  findActiveProductIdBySlug: vi.fn(),
  findByProduct: vi.fn(),
  findRatingsByProducts: vi.fn(),
  findOwnReview: vi.fn(),
  hasDeliveredOrderWithProduct: vi.fn(),
  updateOwnReview: vi.fn(),
  createReview: vi.fn(),
  countReviewsForAdmin: vi.fn(),
  findReviewsForAdmin: vi.fn(),
  setReviewHiddenAt: vi.fn(),
}))

import { REVIEWS_PAGE_SIZE } from "../constants"
import {
  countByProduct,
  countReviewsForAdmin,
  createReview as insertReview,
  deleteOwnReview,
  findActiveProductIdBySlug,
  findByProduct,
  findOwnReview,
  findRatingsByProducts,
  findReviewsForAdmin,
  hasDeliveredOrderWithProduct,
  setReviewHiddenAt,
  updateOwnReview,
  type AdminReviewListItem,
  type OwnReviewItem,
} from "../repositories/review.repository"
import {
  createReview,
  deleteReview,
  getReviewsSectionData,
  listReviewsForAdmin,
  setReviewVisibility,
  updateReview,
} from "./review.service"

const mockEligible = vi.mocked(hasDeliveredOrderWithProduct)
const mockOwnReview = vi.mocked(findOwnReview)

const OWN_REVIEW: OwnReviewItem = {
  id: "r-own",
  rating: 4,
  text: "Moja opinia.",
  createdAt: new Date("2026-03-05T10:00:00Z"),
  hiddenAt: null,
}

const mockProductId = vi.mocked(findActiveProductIdBySlug)
const mockUpdate = vi.mocked(updateOwnReview)
const mockDelete = vi.mocked(deleteOwnReview)

beforeEach(() => {
  mockProductId.mockReset().mockResolvedValue("p-1")
  mockUpdate.mockReset().mockResolvedValue(true)
  mockDelete.mockReset().mockResolvedValue(true)
  vi.mocked(countByProduct).mockReset().mockResolvedValue(0)
  vi.mocked(findByProduct).mockReset().mockResolvedValue([])
  vi.mocked(findRatingsByProducts).mockReset().mockResolvedValue(new Map())
  mockEligible.mockReset().mockResolvedValue(false)
  mockOwnReview.mockReset().mockResolvedValue(null)
  vi.mocked(countReviewsForAdmin).mockReset().mockResolvedValue(0)
  vi.mocked(findReviewsForAdmin).mockReset().mockResolvedValue([])
  vi.mocked(setReviewHiddenAt).mockReset().mockResolvedValue(true)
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
      rating: null,
    })
  })
})

describe("getReviewsSectionData: średnia i liczba opinii", () => {
  it("zwraca średnią i liczbę opinii produktu z jego wpisu w wyniku zapytania grupującego (R11)", async () => {
    vi.mocked(findRatingsByProducts).mockResolvedValue(
      new Map([["p-1", { average: 4.25, count: 8 }]]),
    )

    const data = await getReviewsSectionData("p-1", undefined, null)

    expect(data.rating).toEqual({ average: 4.25, count: 8 })
    expect(findRatingsByProducts).toHaveBeenCalledWith(["p-1"])
  })

  it("liczy średnią i liczbę razem z opinią oglądającego, choć lista i jej łączna liczba jej nie mają (R11)", async () => {
    mockOwnReview.mockResolvedValue(OWN_REVIEW)
    vi.mocked(countByProduct).mockResolvedValue(7)
    vi.mocked(findRatingsByProducts).mockResolvedValue(
      new Map([["p-1", { average: 4.25, count: 8 }]]),
    )

    const data = await getReviewsSectionData("p-1", undefined, { id: "u-1", role: "CUSTOMER" })

    expect(data.total).toBe(7)
    expect(data.rating).toEqual({ average: 4.25, count: 8 })
    expect(countByProduct).toHaveBeenCalledWith("p-1", "u-1")
    expect(findRatingsByProducts).toHaveBeenCalledWith(["p-1"])
  })

  it("dla produktu bez opinii nie zwraca średniej ani liczby (R10)", async () => {
    const data = await getReviewsSectionData("p-1", undefined, null)

    expect(data.rating).toBeNull()
  })
})

describe("createReview", () => {
  const VIEWER = { id: "u-1", role: "CUSTOMER" } as const
  const INPUT = { productSlug: "klawiatura-tkl", rating: 3, text: "Nowa opinia o produkcie." }

  it("autor z ukrytą opinią o produkcie dostaje błąd REVIEW_ALREADY_EXISTS i nic się nie zapisuje (R14)", async () => {
    mockOwnReview.mockResolvedValue({ ...OWN_REVIEW, hiddenAt: new Date("2026-03-06T08:00:00Z") })
    mockEligible.mockResolvedValue(true)

    await expect(createReview(VIEWER, INPUT)).rejects.toMatchObject({
      code: "REVIEW_ALREADY_EXISTS",
    })
    expect(insertReview).not.toHaveBeenCalled()
  })
})

describe("updateReview", () => {
  const VIEWER = { id: "u-1", role: "CUSTOMER" } as const
  const INPUT = { productSlug: "klawiatura-tkl", rating: 3, text: "Poprawiona opinia o produkcie." }

  it("zapisuje nową ocenę i tekst własnej opinii użytkownika w tym produkcie, bez sprawdzania uprawnienia (R14)", async () => {
    await updateReview(VIEWER, INPUT)

    expect(mockProductId).toHaveBeenCalledWith("klawiatura-tkl")
    expect(mockUpdate).toHaveBeenCalledWith("u-1", "p-1", {
      rating: 3,
      text: "Poprawiona opinia o produkcie.",
    })
    expect(mockEligible).not.toHaveBeenCalled()
  })

  it("nieaktywny albo nieistniejący produkt kończy się błędem REVIEW_PRODUCT_UNAVAILABLE i niczego nie zapisuje (R14.3)", async () => {
    mockProductId.mockResolvedValue(null)

    await expect(updateReview(VIEWER, INPUT)).rejects.toMatchObject({
      code: "REVIEW_PRODUCT_UNAVAILABLE",
    })
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it("użytkownik bez własnej opinii o produkcie dostaje błąd REVIEW_NOT_FOUND (R14.2)", async () => {
    mockUpdate.mockResolvedValue(false)

    await expect(updateReview(VIEWER, INPUT)).rejects.toMatchObject({ code: "REVIEW_NOT_FOUND" })
  })
})

describe("deleteReview", () => {
  const VIEWER = { id: "u-1", role: "CUSTOMER" } as const
  const INPUT = { productSlug: "klawiatura-tkl" }

  it("usuwa własną opinię użytkownika o produkcie, bez sprawdzania uprawnienia (R14)", async () => {
    await deleteReview(VIEWER, INPUT)

    expect(mockProductId).toHaveBeenCalledWith("klawiatura-tkl")
    expect(mockDelete).toHaveBeenCalledWith("u-1", "p-1")
    expect(mockEligible).not.toHaveBeenCalled()
  })

  it("nieaktywny albo nieistniejący produkt kończy się błędem REVIEW_PRODUCT_UNAVAILABLE i niczego nie usuwa (R14.3)", async () => {
    mockProductId.mockResolvedValue(null)

    await expect(deleteReview(VIEWER, INPUT)).rejects.toMatchObject({
      code: "REVIEW_PRODUCT_UNAVAILABLE",
    })
    expect(mockDelete).not.toHaveBeenCalled()
  })

  it("użytkownik bez własnej opinii o produkcie dostaje błąd REVIEW_NOT_FOUND (R14.2)", async () => {
    mockDelete.mockResolvedValue(false)

    await expect(deleteReview(VIEWER, INPUT)).rejects.toMatchObject({ code: "REVIEW_NOT_FOUND" })
  })

  it("autor ukrytej opinii dostaje błąd REVIEW_HIDDEN_BY_MODERATION zamiast usunięcia (R17)", async () => {
    mockDelete.mockResolvedValue(false)
    mockOwnReview.mockResolvedValue({ ...OWN_REVIEW, hiddenAt: new Date("2026-03-06T08:00:00Z") })

    await expect(deleteReview(VIEWER, INPUT)).rejects.toMatchObject({
      code: "REVIEW_HIDDEN_BY_MODERATION",
    })
    expect(mockOwnReview).toHaveBeenCalledWith("u-1", "p-1")
  })
})

describe("listReviewsForAdmin", () => {
  const ADMIN_REVIEW: AdminReviewListItem = {
    id: "r-1",
    productName: "Klawiatura Alfa",
    productSlug: "klawiatura-alfa",
    rating: 5,
    text: "Świetna klawiatura.",
    authorEmail: "ala@example.com",
    createdAt: new Date("2026-03-05T10:00:00Z"),
    hiddenAt: null,
  }

  it("zwraca stronę opinii wszystkich produktów z numerem strony i liczbą stron, po 20 na stronę (R2)", async () => {
    vi.mocked(countReviewsForAdmin).mockResolvedValue(45)
    vi.mocked(findReviewsForAdmin).mockResolvedValue([ADMIN_REVIEW])

    const data = await listReviewsForAdmin({ page: 2, visibility: "all" })

    expect(data).toEqual({ items: [ADMIN_REVIEW], total: 45, page: 2, pageCount: 3 })
    expect(findReviewsForAdmin).toHaveBeenCalledWith({ skip: 20, take: 20, visibility: "all" })
  })

  it("strona za ostatnią zwraca ostatnią stronę (R6)", async () => {
    vi.mocked(countReviewsForAdmin).mockResolvedValue(45)

    const data = await listReviewsForAdmin({ page: 99, visibility: "all" })

    expect(data).toMatchObject({ page: 3, pageCount: 3 })
    expect(findReviewsForAdmin).toHaveBeenCalledWith({ skip: 40, take: 20, visibility: "all" })
  })

  it("bez opinii zwraca pustą stronę 1 z 1 (R6)", async () => {
    const data = await listReviewsForAdmin({ page: 4, visibility: "all" })

    expect(data).toEqual({ items: [], total: 0, page: 1, pageCount: 1 })
  })

  describe("filtr widoczności (R3)", () => {
    const visible = { ...ADMIN_REVIEW, id: "r-visible", hiddenAt: null }
    const hidden = { ...ADMIN_REVIEW, id: "r-hidden", hiddenAt: new Date("2026-03-06T08:00:00Z") }
    // Repozytorium przefiltrowałoby po `hiddenAt`: atrapa robi to samo na dwóch opiniach, więc test widzi,
    // czy serwis przekazuje wybór do zapytania o stronę i do zliczenia, z którego idą liczba stron i ostatnia strona.
    const matches = (visibility: string, review: AdminReviewListItem) =>
      visibility === "visible"
        ? review.hiddenAt === null
        : visibility === "hidden"
          ? review.hiddenAt !== null
          : true
    beforeEach(() => {
      vi.mocked(countReviewsForAdmin).mockImplementation(
        async (visibility) => [visible, hidden].filter((r) => matches(visibility, r)).length,
      )
      vi.mocked(findReviewsForAdmin).mockImplementation(async ({ visibility }) =>
        [visible, hidden].filter((r) => matches(visibility, r)),
      )
    })

    it.each([
      ["visible", [visible], 1],
      ["hidden", [hidden], 1],
      ["all", [visible, hidden], 2],
    ] as const)("wybór %s zwraca właściwe opinie i liczbę", async (visibility, items, total) => {
      const data = await listReviewsForAdmin({ page: 1, visibility })

      expect(data).toEqual({ items, total, page: 1, pageCount: 1 })
    })

    it("nieznany wybór zwraca wszystkie opinie", async () => {
      const data = await listReviewsForAdmin({ page: 1, visibility: "bogus" as never })

      expect(data.items).toEqual([visible, hidden])
    })

    it("liczba stron i przycięcie ostatniej strony idą za przefiltrowaną liczbą", async () => {
      vi.mocked(countReviewsForAdmin).mockImplementation(async (visibility) =>
        visibility === "hidden" ? 21 : 45,
      )

      const data = await listReviewsForAdmin({ page: 9, visibility: "hidden" })

      expect(data).toMatchObject({ total: 21, page: 2, pageCount: 2 })
      expect(findReviewsForAdmin).toHaveBeenCalledWith({ skip: 20, take: 20, visibility: "hidden" })
    })
  })
})

describe("setReviewVisibility", () => {
  it("ukrycie zapisuje chwilę ukrycia jako `hiddenAt` (R8.1, D3)", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-03-07T09:15:00Z"))
    try {
      await setReviewVisibility("r-1", true)
    } finally {
      vi.useRealTimers()
    }

    expect(setReviewHiddenAt).toHaveBeenCalledWith("r-1", new Date("2026-03-07T09:15:00Z"))
  })

  it("przywrócenie zeruje `hiddenAt` (R8.2, D3)", async () => {
    await setReviewVisibility("r-1", false)

    expect(setReviewHiddenAt).toHaveBeenCalledWith("r-1", null)
  })

  it("opinii, której już nie ma, odmawia błędem REVIEW_GONE", async () => {
    vi.mocked(setReviewHiddenAt).mockResolvedValue(false)

    await expect(setReviewVisibility("r-gone", true)).rejects.toMatchObject({ code: "REVIEW_GONE" })
  })
})

describe("strona opróżniona między liczeniem a pobraniem", () => {
  it("getReviewsSectionData liczy i czyta stronę od nowa, zamiast zwrócić pustą listę", async () => {
    vi.mocked(countByProduct).mockResolvedValueOnce(11).mockResolvedValueOnce(10)
    vi.mocked(findByProduct).mockResolvedValueOnce([]).mockResolvedValueOnce([OWN_REVIEW])

    const data = await getReviewsSectionData("p-1", "2")

    expect(data).toMatchObject({ items: [OWN_REVIEW], total: 10, page: 1, pageCount: 1 })
    expect(findByProduct).toHaveBeenLastCalledWith("p-1", expect.objectContaining({ skip: 0 }))
  })

  it("listReviewsForAdmin liczy i czyta stronę od nowa, zamiast zwrócić pustą listę", async () => {
    vi.mocked(countReviewsForAdmin).mockResolvedValueOnce(21).mockResolvedValueOnce(20)
    vi.mocked(findReviewsForAdmin)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: "r-1" } as AdminReviewListItem])

    const result = await listReviewsForAdmin({ page: 2, visibility: "all" })

    expect(result).toMatchObject({ total: 20, page: 1, pageCount: 1 })
    expect(result.items).toHaveLength(1)
  })

  it("pustej strony nie czyta w nieskończoność: po kilku próbach zwraca to, co ma", async () => {
    vi.mocked(countByProduct).mockResolvedValue(25)
    vi.mocked(findByProduct).mockResolvedValue([])

    const data = await getReviewsSectionData("p-1", "3")

    expect(data.items).toEqual([])
    expect(findByProduct).toHaveBeenCalledTimes(3)
  })
})
