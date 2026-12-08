import { beforeEach, describe, expect, it, vi } from "vitest"

// Repo mockowane factory-em, a `prisma` pustym obiektem: test jednostkowy nie dotyka bazy ani env.
vi.mock("../repositories/order.repository", () => ({
  findOrdersByUserId: vi.fn(),
}))
vi.mock("@/lib/db/prisma", () => ({ prisma: {} }))

import * as orderRepository from "../repositories/order.repository"
import { listOrdersForUser } from "./order.service"

const mockFind = vi.mocked(orderRepository.findOrdersByUserId)

describe("listOrdersForUser", () => {
  beforeEach(() => mockFind.mockReset())

  it.each([
    [0, 1],
    [10, 1],
    [11, 2],
    [25, 3],
  ])("dla %i zamówień pageCount wynosi %i", async (total, pageCount) => {
    mockFind.mockResolvedValue({ items: [], total })

    const result = await listOrdersForUser("user-1", "1")

    expect(result.total).toBe(total)
    expect(result.pageCount).toBe(pageCount)
  })

  it("prosi repozytorium o wycinek ORDERS_PAGE_SIZE dla wskazanej strony i zwraca pozycje", async () => {
    const items = [{ orderNumber: "DG-1" }] as unknown as Awaited<
      ReturnType<typeof orderRepository.findOrdersByUserId>
    >["items"]
    mockFind.mockResolvedValue({ items, total: 25 })

    const result = await listOrdersForUser("user-1", "3")

    expect(mockFind).toHaveBeenCalledWith("user-1", { skip: 20, take: 10 })
    expect(result.items).toBe(items)
    expect(result.page).toBe(3)
  })

  it.each([undefined, "abc", "0", "-1", "1.5", ""])(
    "brakująca lub nieprawidłowa wartość page (%j) daje stronę 1",
    async (raw) => {
      mockFind.mockResolvedValue({ items: [], total: 25 })

      const result = await listOrdersForUser("user-1", raw)

      expect(result.page).toBe(1)
      expect(mockFind).toHaveBeenCalledWith("user-1", { skip: 0, take: 10 })
    },
  )

  it("page większy niż pageCount jest zgłaszany razem z ostatnią stroną, żeby wołający mógł przekierować", async () => {
    mockFind.mockResolvedValue({ items: [], total: 11 })

    const result = await listOrdersForUser("user-1", "5")

    expect(result.page).toBe(5)
    expect(result.pageCount).toBe(2)
  })
})
