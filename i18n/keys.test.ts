import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"

import { describe, expect, it } from "vitest"

const PL_DIR = path.join(__dirname, "pl")
const EN_DIR = path.join(__dirname, "en")
const WITHOUT_EN = new Set(["admin/admin.json"])

function listJsonFiles(dir: string, prefix = ""): string[] {
  return readdirSync(dir).flatMap((name) => {
    const relative = prefix ? `${prefix}/${name}` : name
    if (statSync(path.join(dir, name)).isDirectory()) {
      return listJsonFiles(path.join(dir, name), relative)
    }
    return name.endsWith(".json") ? [relative] : []
  })
}

function leafKeys(value: unknown, prefix = ""): string[] {
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) =>
      leafKeys(child, prefix ? `${prefix}.${key}` : key),
    )
  }
  return [prefix]
}

function readKeys(file: string): string[] {
  return leafKeys(JSON.parse(readFileSync(file, "utf8"))).sort()
}

const plFiles = listJsonFiles(PL_DIR)
  .filter((file) => !WITHOUT_EN.has(file))
  .sort()
const enFiles = listJsonFiles(EN_DIR).sort()

describe("parity of Polish and English translation files", () => {
  it("każdy polski plik poza panelem admina ma angielski odpowiednik i odwrotnie", () => {
    expect(enFiles).toEqual(plFiles)
  })

  it.each(plFiles)("%s ma w EN te same klucze co w PL", (file) => {
    const pl = readKeys(path.join(PL_DIR, file))
    const en = readKeys(path.join(EN_DIR, file))

    expect(en.filter((key) => !pl.includes(key))).toEqual([])
    expect(pl.filter((key) => !en.includes(key))).toEqual([])
  })
})
