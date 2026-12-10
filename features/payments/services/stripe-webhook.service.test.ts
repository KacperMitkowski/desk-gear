import { beforeEach, describe, expect, it, vi } from "vitest"

// Prisma + changeStatus mockowane: test nie dotyka bazy ani env.
vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    stripeWebhookEvent: { create: vi.fn() },
    order: { findUnique: vi.fn() },
  },
}))
vi.mock("@/features/orders/services/order.service", () => ({
  changeStatus: vi.fn(),
}))

import { changeStatus } from "@/features/orders/services/order.service"
import { prisma } from "@/lib/db/prisma"

import { handleStripeEvent } from "./stripe-webhook.service"

const mockCreate = vi.mocked(prisma.stripeWebhookEvent.create)
const mockFind = vi.mocked(prisma.order.findUnique)
const mockChange = vi.mocked(changeStatus)

function completedEvent(id = "evt_1") {
  return {
    id,
    type: "checkout.session.completed",
    data: { object: { id: "cs_1", metadata: { orderNumber: "DG-2026-000001" } } },
  }
}

describe("handleStripeEvent (#73)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockCreate.mockResolvedValue({ id: "w1" } as never)
    mockFind.mockResolvedValue({ id: "order-1", status: "PENDING" } as never)
    mockChange.mockResolvedValue({ status: "PAID" } as never)
  })

  it("checkout.session.completed -> PAID przez changeStatus", async () => {
    const outcome = await handleStripeEvent(completedEvent())

    expect(outcome).toEqual({ handled: "paid", orderNumber: "DG-2026-000001" })
    expect(mockChange).toHaveBeenCalledWith("order-1", "PAID", { reason: "stripe:evt_1" })
  })

  it("to samo zdarzenie wysłane dwa razy zmienia status raz (idempotencja)", async () => {
    mockCreate.mockRejectedValueOnce(new Error("P2002 unique constraint failed"))

    const first = await handleStripeEvent(completedEvent("evt_dup"))
    mockCreate.mockResolvedValue({ id: "w2" } as never)
    const second = await handleStripeEvent(completedEvent("evt_dup"))

    expect(first).toEqual({ handled: "duplicate" })
    expect(mockChange).toHaveBeenCalledTimes(1)
    void second
  })

  it("checkout.session.expired -> CANCELLED (zwrot stanu przez changeStatus)", async () => {
    mockChange.mockResolvedValue({ status: "CANCELLED" } as never)

    const outcome = await handleStripeEvent({
      id: "evt_exp",
      type: "checkout.session.expired",
      data: { object: { id: "cs_2", metadata: { orderNumber: "DG-2026-000002" } } },
    })

    expect(outcome).toEqual({ handled: "cancelled", orderNumber: "DG-2026-000002" })
    expect(mockChange).toHaveBeenCalledWith("order-1", "CANCELLED", { reason: "stripe:evt_exp" })
  })

  it("nieznane zdarzenie jest ignorowane bez zmiany statusu", async () => {
    const outcome = await handleStripeEvent({
      id: "evt_x",
      type: "payment_intent.created",
      data: { object: { id: "pi_1", metadata: { orderNumber: "DG-2026-000001" } } },
    })

    expect(outcome.handled).toBe("ignored")
    expect(mockChange).not.toHaveBeenCalled()
  })
})
