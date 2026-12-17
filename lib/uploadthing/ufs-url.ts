// `appId` naszej aplikacji UploadThing: token to base64 z JSON-em `{ apiKey, appId, regions }`. Zły token (nie base64,
// nie JSON, bez `appId`) to brak appId, tak samo jak brak tokena.
function appIdFromToken(token: string | undefined): string | null {
  if (!token) return null
  try {
    const parsed: unknown = JSON.parse(Buffer.from(token, "base64").toString("utf8"))
    if (typeof parsed !== "object" || parsed === null || !("appId" in parsed)) return null
    return typeof parsed.appId === "string" && parsed.appId !== "" ? parsed.appId : null
  } catch {
    return null
  }
}

// Czy nowy obrazek `{url, key}` z formularza pochodzi z naszej aplikacji UploadThing (R7, R8): url to dokładnie
// `https://<appId>.ufs.sh/f/<key>`, gdzie `appId` pochodzi z tokena, a klucz w adresie jest równy `key`. Inny host,
// inny klucz, port, dane logowania, zapytanie albo brak tokena to nie nasz obrazek (R8.1-R8.3).
export function isOwnUfsImage(
  image: { url: string; key: string },
  token: string | undefined,
): boolean {
  const appId = appIdFromToken(token)
  if (appId === null || image.key === "") return false
  let url: URL
  try {
    url = new URL(image.url)
  } catch {
    return false
  }
  return (
    url.protocol === "https:" &&
    url.hostname === `${appId}.ufs.sh` &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    url.search === "" &&
    url.hash === "" &&
    url.pathname === `/f/${image.key}`
  )
}
