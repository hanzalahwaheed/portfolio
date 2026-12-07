import assert from "node:assert/strict"
import test from "node:test"
import { runInNewContext } from "node:vm"
import { colorSchemeInitScript } from "@/lib/color-scheme"

function renderDocument(getItem: () => string | null, systemDark: boolean) {
  const attributes = new Map<string, string>()
  runInNewContext(colorSchemeInitScript, {
    localStorage: { getItem },
    matchMedia: () => ({ matches: systemDark }),
    document: { documentElement: { setAttribute: (key: string, value: string) => attributes.set(key, value) } },
  })
  return attributes.get("data-theme")
}

test("a stored light or dark choice overrides the system setting", () => {
  assert.equal(
    renderDocument(() => "light", true),
    "light",
  )
  assert.equal(
    renderDocument(() => "dark", false),
    "dark",
  )
})

test("the system setting applies when no explicit choice is stored", () => {
  for (const stored of [null, "system", "garbage"]) {
    assert.equal(
      renderDocument(() => stored, true),
      "dark",
    )
    assert.equal(
      renderDocument(() => stored, false),
      "light",
    )
  }
})

test("unavailable storage falls back to the system setting", () => {
  const blocked = () => {
    throw new Error("blocked")
  }
  assert.equal(renderDocument(blocked, true), "dark")
  assert.equal(renderDocument(blocked, false), "light")
})
