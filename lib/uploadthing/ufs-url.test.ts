import { describe, expect, it } from "vitest"

import { isOwnUfsImage } from "./ufs-url"

// Token UploadThing to base64 z JSON-a z `appId` (ten sam kształt, jaki wystawia konsola UploadThing).
function tokenFor(appId: string): string {
  return Buffer.from(JSON.stringify({ apiKey: "sk_live_test", appId, regions: ["sea1"] })).toString(
    "base64",
  )
}

const TOKEN = tokenFor("abc123")

describe("isOwnUfsImage", () => {
  it("przyjmuje url https://<appId>.ufs.sh/f/<key> z appId z tokena i kluczem równym key (R7)", () => {
    const image = { url: "https://abc123.ufs.sh/f/key-1_AbC", key: "key-1_AbC" }

    expect(isOwnUfsImage(image, TOKEN)).toBe(true)
  })

  it.each([
    ["host innej aplikacji UploadThing", "https://other.ufs.sh/f/key-1", "key-1"],
    ["obcy host", "https://example.com/f/key-1", "key-1"],
    [
      "host z naszym appId jako poddomeną obcego",
      "https://abc123.ufs.sh.evil.test/f/key-1",
      "key-1",
    ],
    ["obcy host z naszym appId w ścieżce", "https://evil.test/abc123.ufs.sh/f/key-1", "key-1"],
    ["adres bez https", "http://abc123.ufs.sh/f/key-1", "key-1"],
    ["klucz w adresie różny od key (R8.2)", "https://abc123.ufs.sh/f/key-2", "key-1"],
    ["adres z dopisaną ścieżką po kluczu", "https://abc123.ufs.sh/f/key-1/extra", "key-1"],
    ["adres z zapytaniem", "https://abc123.ufs.sh/f/key-1?x=1", "key-1"],
    ["adres z danymi logowania", "https://user@abc123.ufs.sh/f/key-1", "key-1"],
    ["adres z portem", "https://abc123.ufs.sh:8443/f/key-1", "key-1"],
    ["ścieżka inna niż /f/", "https://abc123.ufs.sh/a/key-1", "key-1"],
    ["pusty klucz", "https://abc123.ufs.sh/f/", ""],
    ["tekst, który nie jest adresem", "abc", "abc"],
  ])("odrzuca %s (R8.1, R8.2)", (_label, url, key) => {
    expect(isOwnUfsImage({ url, key }, TOKEN)).toBe(false)
  })

  it("odrzuca nowy obrazek, gdy tokena brak (R8.3)", () => {
    const image = { url: "https://abc123.ufs.sh/f/key-1", key: "key-1" }

    expect(isOwnUfsImage(image, undefined)).toBe(false)
    expect(isOwnUfsImage(image, "")).toBe(false)
  })

  it.each([
    ["tekst, który nie jest base64 z JSON-em", "nie-token"],
    ["JSON bez appId", Buffer.from(JSON.stringify({ apiKey: "sk" })).toString("base64")],
    ["JSON z pustym appId", tokenFor("")],
  ])("odrzuca nowy obrazek, gdy token to %s", (_label, token) => {
    const image = { url: "https://abc123.ufs.sh/f/key-1", key: "key-1" }

    expect(isOwnUfsImage(image, token)).toBe(false)
  })
})
