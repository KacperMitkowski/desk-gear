import { describe, expect, it } from "vitest"

import type { OrderStatus } from "@/lib/generated/prisma"

import { allowedTransitions, isTransitionAllowed } from "./transitions"

const ALL_STATUSES: OrderStatus[] = [
  "PENDING",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
]

// Siedem przejść z R1; wszystko poza nimi ma być niedozwolone.
const ALLOWED_PAIRS = new Set([
  "PENDING>PAID",
  "PENDING>CANCELLED",
  "PAID>PROCESSING",
  "PAID>CANCELLED",
  "PROCESSING>SHIPPED",
  "PROCESSING>CANCELLED",
  "SHIPPED>DELIVERED",
])

const REJECTED_PAIRS = ALL_STATUSES.flatMap((from) =>
  ALL_STATUSES.map((to) => [from, to] as const),
).filter(([from, to]) => !ALLOWED_PAIRS.has(`${from}>${to}`))

describe("isTransitionAllowed", () => {
  it.each([
    ["PENDING", "PAID"],
    ["PENDING", "CANCELLED"],
    ["PAID", "PROCESSING"],
    ["PAID", "CANCELLED"],
    ["PROCESSING", "SHIPPED"],
    ["PROCESSING", "CANCELLED"],
    ["SHIPPED", "DELIVERED"],
  ] as const)("allows %s -> %s", (from, to) => {
    expect(isTransitionAllowed(from, to)).toBe(true)
  })
})

describe("isTransitionAllowed, pary spoza R1", () => {
  it("jest 29 par spoza R1: te same statusy, wyjścia z DELIVERED i CANCELLED, SHIPPED -> CANCELLED i reszta", () => {
    expect(REJECTED_PAIRS).toHaveLength(29)
  })

  it.each(REJECTED_PAIRS)("odrzuca %s -> %s", (from, to) => {
    expect(isTransitionAllowed(from, to)).toBe(false)
  })
})

describe("allowedTransitions", () => {
  it.each([
    ["PENDING", ["PAID", "CANCELLED"]],
    ["PAID", ["PROCESSING", "CANCELLED"]],
    ["PROCESSING", ["SHIPPED", "CANCELLED"]],
    ["SHIPPED", ["DELIVERED"]],
    ["DELIVERED", []],
    ["CANCELLED", []],
  ] as const)("z %s prowadzi do %j", (from, targets) => {
    expect(allowedTransitions(from)).toEqual(targets)
  })
})
