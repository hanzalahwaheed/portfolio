import assert from "node:assert/strict"
import { register } from "node:module"
import test from "node:test"

type Row = Record<string, unknown>

interface State {
  rows: Row[]
  deleted: string[]
  puts: Array<{ key: string; value: unknown }>
  adminGateCalls: string[]
  adminAuthorized: boolean
}

const state: State = {
  rows: [],
  deleted: [],
  puts: [],
  adminGateCalls: [],
  adminAuthorized: true,
}

Object.assign(globalThis, { __blogMutationTestState: state })

const stub = (source: string) => `data:text/javascript,${encodeURIComponent(source)}`

const stubs: Record<string, string> = {
  "@tanstack/react-start": stub(`
    export function createServerFn() {
      let validate = data => data
      const api = {
        inputValidator(fn) { validate = fn; return api },
        handler(fn) { return async input => fn({ data: validate(input?.data) }) },
      }
      return api
    }
  `),
  "@tanstack/react-router": stub(`
    export function redirect(options) {
      const error = new Error("redirect")
      error.redirect = options
      throw error
    }
  `),
  "@/lib/admin-auth.server": stub(`
    const state = globalThis.__blogMutationTestState
    export function requireAdmin() {
      state.adminGateCalls.push("requireAdmin")
      if (!state.adminAuthorized) throw new Error("redirect")
    }
    export function requireAdminForMutation() {
      state.adminGateCalls.push("requireAdminForMutation")
      if (!state.adminAuthorized) throw new Error("Unauthorized")
    }
    export function verifyAdmin() {
      state.adminGateCalls.push("verifyAdmin")
      return state.adminAuthorized
    }
  `),
  "@/lib/cache": stub(`
    const state = globalThis.__blogMutationTestState
    export function cacheRequest(path) { return path }
    export async function getCachedJson() { return undefined }
    export async function putCachedJson(request, value) { state.puts.push({ key: request, value }) }
    export async function deleteCachedRequests(requests) { state.deleted.push(...requests) }
  `),
  "drizzle-orm": stub(`
    export function eq(column, value) { return { column, value } }
    export function desc(column) { return { column, descending: true } }
  `),
  uuidv7: stub(`
    let counter = 0
    export function uuidv7() { counter += 1; return "id-" + counter }
  `),
  "@/db": stub(`
    const state = globalThis.__blogMutationTestState
    export const posts = { id: "id", slug: "slug", published: "published", createdAt: "createdAt" }

    function matches(row, condition) {
      return condition ? row[condition.column] === condition.value : true
    }

    function query() {
      const builder = {
        condition: null,
        order: null,
        max: null,
        from() { return builder },
        where(condition) { builder.condition = condition; return builder },
        orderBy(order) { builder.order = order; return builder },
        limit(max) { builder.max = max; return builder },
        then(resolve, reject) {
          let rows = state.rows.filter(row => matches(row, builder.condition)).map(row => ({ ...row }))
          if (builder.order?.descending) {
            rows = rows.toSorted((a, b) => Number(b[builder.order.column]) - Number(a[builder.order.column]))
          }
          if (builder.max !== null) rows = rows.slice(0, builder.max)
          return Promise.resolve(rows).then(resolve, reject)
        },
      }
      return builder
    }

    export const db = {
      select() { return query() },
      insert() {
        return {
          values(values) {
            const row = { createdAt: 1, ...values }
            state.rows.push(row)
            return Promise.resolve(row)
          },
        }
      },
      update() {
        return {
          set(values) {
            return {
              where(condition) {
                for (const row of state.rows) {
                  if (matches(row, condition)) Object.assign(row, values)
                }
                return Promise.resolve()
              },
            }
          },
        }
      },
      delete() {
        return {
          where(condition) {
            state.rows = state.rows.filter(row => !matches(row, condition))
            return Promise.resolve()
          },
        }
      },
    }
  `),
}

const loaderHooks = `
  const stubs = ${JSON.stringify(stubs)}
  export async function resolve(specifier, context, nextResolve) {
    if (stubs[specifier]) return { url: stubs[specifier], shortCircuit: true, format: "module" }
    return nextResolve(specifier, context)
  }
`

register(`data:text/javascript,${encodeURIComponent(loaderHooks)}`)

const blogs = await import("@/lib/blogs")

const summariesKeys = ["/cache/blog-summaries/v1", "/cache/blog-summaries/v1/home"]
const slugKey = (slug: string) => `/cache/blogs/${encodeURIComponent(slug)}`

function reset() {
  state.rows = []
  state.deleted = []
  state.puts = []
  state.adminGateCalls = []
  state.adminAuthorized = true
}

function storedRow(overrides: Row = {}): Row {
  return {
    id: "id-1",
    title: "A post",
    slug: "a-post",
    content: "Body text",
    excerpt: null,
    coverImage: null,
    readTime: null,
    published: true,
    publishedAt: new Date("2026-01-02T00:00:00.000Z"),
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-03T00:00:00.000Z"),
    ...overrides,
  }
}

function postFormData(overrides: Record<string, string> = {}) {
  const form = new FormData()
  const values = {
    id: "id-1",
    title: "A post",
    slug: "a-post",
    content: "Body text",
    excerpt: "",
    coverImage: "",
    readTime: "",
    published: "on",
    ...overrides,
  }
  for (const [key, value] of Object.entries(values)) form.append(key, value)
  return form
}

async function captureRedirect(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    assert.equal((error as { redirect?: { to: string } }).redirect?.to, "/admin")
    return
  }
  assert.fail("Expected the mutation to redirect to /admin")
}

test("create requires admin, stores the post and clears every public cache key", async () => {
  reset()
  await captureRedirect(blogs.createPost({ data: postFormData() }))

  assert.deepEqual(state.adminGateCalls, ["requireAdminForMutation"])
  assert.equal(state.rows.length, 1)
  assert.equal(state.rows[0].slug, "a-post")
  assert.deepEqual(state.deleted.toSorted(), [...summariesKeys, slugKey("a-post")].toSorted())
})

test("create refuses a duplicate slug and writes nothing", async () => {
  reset()
  state.rows = [storedRow({ id: "existing" })]
  await assert.rejects(blogs.createPost({ data: postFormData() }), /already exists/)
  assert.equal(state.rows.length, 1)
  assert.deepEqual(state.deleted, [])
})

test("update clears the old slug and the new slug after a rename", async () => {
  reset()
  state.rows = [storedRow({ slug: "old-slug" })]
  await captureRedirect(blogs.updatePost({ data: postFormData({ slug: "new-slug" }) }))

  assert.deepEqual(state.adminGateCalls, ["requireAdminForMutation"])
  assert.equal(state.rows[0].slug, "new-slug")
  assert.deepEqual(state.deleted.toSorted(), [...summariesKeys, slugKey("old-slug"), slugKey("new-slug")].toSorted())
})

test("delete requires admin, removes the row and clears its cache keys", async () => {
  reset()
  state.rows = [storedRow()]
  assert.deepEqual(await blogs.deletePost({ data: { id: "id-1" } }), { ok: true })

  assert.deepEqual(state.adminGateCalls, ["requireAdminForMutation"])
  assert.deepEqual(state.rows, [])
  assert.deepEqual(state.deleted.toSorted(), [...summariesKeys, slugKey("a-post")].toSorted())
})

test("an unauthorized mutation changes no data and clears no cache", async () => {
  for (const run of [
    () => blogs.createPost({ data: postFormData() }),
    () => blogs.updatePost({ data: postFormData() }),
    () => blogs.deletePost({ data: { id: "id-1" } }),
  ]) {
    reset()
    state.adminAuthorized = false
    state.rows = [storedRow()]
    await assert.rejects(run(), /Unauthorized/)
    assert.deepEqual(state.rows, [storedRow()])
    assert.deepEqual(state.deleted, [])
  }
})

test("admin reads require admin before they touch the database", async () => {
  reset()
  state.rows = [storedRow()]
  await blogs.getAllPostsAdmin()
  assert.deepEqual(state.adminGateCalls, ["requireAdmin"])

  reset()
  state.adminAuthorized = false
  await assert.rejects(blogs.getAllPostsAdmin(), /redirect/)
})

test("public reads cache under the view key and hide unpublished posts", async () => {
  reset()
  state.rows = [
    storedRow(),
    storedRow({ id: "id-2", slug: "draft", published: false, createdAt: new Date("2026-01-05T00:00:00.000Z") }),
  ]

  const all = await blogs.getPosts({ data: "all" })
  assert.deepEqual(
    all.map(post => post.slug),
    ["a-post"],
  )
  assert.deepEqual(state.puts.at(-1)?.key, "/cache/blog-summaries/v1")

  await blogs.getPosts({ data: "home" })
  assert.deepEqual(state.puts.at(-1)?.key, "/cache/blog-summaries/v1/home")

  assert.equal(await blogs.getPost({ data: { slug: "draft" } }), null)
  assert.equal(state.puts.at(-1)?.key, slugKey("draft"))
  assert.equal((await blogs.getPost({ data: { slug: "a-post" } }))?.slug, "a-post")
})
