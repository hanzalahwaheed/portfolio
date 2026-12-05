import assert from "node:assert/strict"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import test from "node:test"

const root = new URL("..", import.meta.url).pathname

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap(entry => {
    const path = join(directory, entry)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(entry) ? [path] : []
  })
}

const files = sourceFiles(join(root, "src"))
const relative = (path: string) => path.slice(root.length)
const sources = files.map(path => ({ path: relative(path), text: readFileSync(path, "utf8") }))

test("the server-only admin helper is never imported statically", () => {
  const offenders = sources.filter(({ text }) => /^\s*import\s[^\n]*admin-auth\.server/m.test(text))
  assert.deepEqual(
    offenders.map(file => file.path),
    [],
    "Load @/lib/admin-auth.server with `await import(...)` inside the handler.",
  )
})

test("every posts mutation is admin gated and clears the public cache", () => {
  const mutating = sources.filter(({ text }) => /db\s*\.\s*(insert|update|delete)\s*\(\s*posts\s*\)/.test(text))
  assert.ok(mutating.length > 0, "Expected to find posts mutations")

  for (const { path, text } of mutating) {
    assert.match(text, /requireAdminForMutation\(\)/, `${path} mutates posts without an admin gate`)
    assert.match(text, /clearPublicPostCache\(/, `${path} mutates posts without a cache invalidation`)
  }
})

test("every POST route handler verifies admin before it runs", () => {
  const handlers = sources.filter(({ text }) => /POST:\s*async/.test(text))
  for (const { path, text } of handlers) {
    assert.match(text, /(verifyAdmin|requireAdminForMutation)\(\)/, `${path} exposes an ungated POST handler`)
  }
})

test("no Next.js modules are imported", () => {
  const offenders = sources.filter(({ text }) => /from\s+["']next(\/|["'])/.test(text))
  assert.deepEqual(
    offenders.map(file => file.path),
    [],
  )
})

test("every route file is declared in the generated route tree", () => {
  const routeTree = readFileSync(join(root, "src/routeTree.gen.ts"), "utf8")
  const routeFiles = sources.filter(({ path }) => path.startsWith("src/routes/") && !path.endsWith("__root.tsx"))

  for (const { path } of routeFiles) {
    const name = path.slice("src/routes/".length).replace(/\.tsx?$/, "")
    assert.ok(routeTree.includes(name), `${path} is missing from src/routeTree.gen.ts. Run npm run build.`)
  }
})
