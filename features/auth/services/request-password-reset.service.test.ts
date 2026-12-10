import { describe, expect, it, vi } from "vitest"

// Decyzja jest czystą funkcją; importowane zależności (env, baza, Resend) tylko nie mogą się ładować w jsdom.
vi.mock("@/env", () => ({ env: {} }))
vi.mock("@/lib/db/prisma", () => ({ prisma: {} }))
vi.mock("@/lib/email/resend", () => ({ isEmailEnabled: vi.fn(), sendEmail: vi.fn() }))

import { decideResetLinkDelivery } from "./request-password-reset.service"

describe("decideResetLinkDelivery", () => {
  it("w podglądzie Vercela (NODE_ENV=production) bez Resend nie wysyła maila i loguje link", () => {
    expect(
      decideResetLinkDelivery({ nodeEnv: "production", vercelEnv: "preview", emailEnabled: false }),
    ).toEqual({ sendEmail: false, logLink: true })
  })

  it.each([
    ["unset", undefined],
    ["production", "production"],
  ])("na produkcji (VERCEL_ENV %s) z wyłączonym mailem nie loguje linku", (_label, vercelEnv) => {
    expect(
      decideResetLinkDelivery({ nodeEnv: "production", vercelEnv, emailEnabled: false }),
    ).toEqual({ sendEmail: false, logLink: false })
  })
})
