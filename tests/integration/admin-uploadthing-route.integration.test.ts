import { http, HttpResponse } from "msw"
import { NextRequest } from "next/server"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { server } from "../mocks/server"

// Sesja jest mockowana jak w admin-panel-access: next-auth nie działa w node-owym Vitest. requireRole i router
// UploadThing są prawdziwe; obca (foreign) jest tylko aplikacja UploadThing, którą udaje msw.
type MockSession = { user: { id?: string; role?: "ADMIN" | "CUSTOMER" } } | null
const session = vi.hoisted(() => ({ value: null as MockSession }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => session.value),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

import { POST } from "@/app/api/uploadthing/route"

// Token UploadThing to base64 z JSON-em { apiKey, appId, regions }: wartości testowe, nie prawdziwa aplikacja.
const token = Buffer.from(
  JSON.stringify({ apiKey: "sk_test_integration", appId: "testapp", regions: ["sea1"] }),
).toString("base64")

let previousToken: string | undefined
beforeAll(() => {
  previousToken = process.env.UPLOADTHING_TOKEN
  process.env.UPLOADTHING_TOKEN = token
})
afterAll(() => {
  if (previousToken === undefined) delete process.env.UPLOADTHING_TOKEN
  else process.env.UPLOADTHING_TOKEN = previousToken
})

beforeEach(() => {
  session.value = null
  // UploadThing rejestruje metadane wgrania w swoim API: msw odpowiada jak ono.
  server.use(
    http.post("https://sea1.ingest.uploadthing.com/route-metadata", () =>
      HttpResponse.json({ ok: true }),
    ),
  )
})

function uploadRequest() {
  return new NextRequest("http://localhost/api/uploadthing?actionType=upload&slug=productImage", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      files: [
        { name: "a.jpg", size: 1024, type: "image/jpeg" },
        { name: "b.png", size: 2048, type: "image/png" },
      ],
    }),
  })
}

describe("POST /api/uploadthing", () => {
  it("odrzuca gościa i klienta przed wgraniem, a admina przepuszcza i zwraca adresy do wgrania", async () => {
    const guest = await POST(uploadRequest())
    expect(guest.status).toBe(403)
    expect(await guest.json()).not.toBeInstanceOf(Array)

    session.value = { user: { id: "customer-id", role: "CUSTOMER" } }
    const customer = await POST(uploadRequest())
    expect(customer.status).toBe(403)
    expect(await customer.json()).not.toBeInstanceOf(Array)

    session.value = { user: { id: "admin-id", role: "ADMIN" } }
    const admin = await POST(uploadRequest())
    expect(admin.status).toBe(200)
    const presigned = (await admin.json()) as { url: string; key: string; name: string }[]
    expect(presigned.map((file) => file.name)).toEqual(["a.jpg", "b.png"])
    for (const file of presigned) {
      expect(file.key).not.toBe("")
      expect(file.url).toContain("https://sea1.ingest.uploadthing.com/")
    }
  })
})
