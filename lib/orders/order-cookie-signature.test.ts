import { describe, expect, it } from "vitest"

import { signOrderCookie, verifyOrderCookie } from "./order-cookie-signature"

const SECRET = "s".repeat(32)
const NOW = 1_800_000_000

describe("podpis cookie zamówienia gościa", () => {
  it("zwraca numer zamówienia z ważnego cookie", () => {
    const value = signOrderCookie("DG-2026-0007", NOW + 60, SECRET)
    expect(verifyOrderCookie(value, NOW, SECRET)).toBe("DG-2026-0007")
  })

  it.each([
    ["brak cookie", undefined],
    ["sam numer, jak przed podpisem", "DG-2026-0007"],
    ["numer i termin bez podpisu", `DG-2026-0007.${NOW + 60}`],
    [
      "podmieniony numer",
      signOrderCookie("DG-2026-0007", NOW + 60, SECRET).replace("0007", "0008"),
    ],
    [
      "przedłużony termin",
      signOrderCookie("DG-2026-0007", NOW + 60, SECRET).replace(
        String(NOW + 60),
        String(NOW + 9999),
      ),
    ],
    ["podpis innym sekretem", signOrderCookie("DG-2026-0007", NOW + 60, "x".repeat(32))],
    ["wygasły termin", signOrderCookie("DG-2026-0007", NOW, SECRET)],
  ])("odrzuca cookie: %s", (_case, value) => {
    expect(verifyOrderCookie(value, NOW, SECRET)).toBeNull()
  })
})
