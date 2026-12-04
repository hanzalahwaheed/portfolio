import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start"

const LEGACY_BLOGS_PATH = /^\/blogs(?:\/(.*))?$/

export function legacyBlogsRedirectUrl(requestUrl: string) {
  const url = new URL(requestUrl)
  const match = LEGACY_BLOGS_PATH.exec(url.pathname)
  if (!match) return null
  const slug = match[1]?.replace(/^\/+|\/+$/g, "")
  return new URL(`${slug ? `/writing/${slug}` : "/writing"}${url.search}`, url)
}

const legacyBlogsRedirect = createMiddleware().server(({ request, next }) => {
  const target = legacyBlogsRedirectUrl(request.url)
  if (target) return Response.redirect(target, 301)
  return next()
})

const csrfMiddleware = createCsrfMiddleware({
  filter: ctx => ctx.handlerType === "serverFn",
})

export const startInstance = createStart(() => ({
  requestMiddleware: [legacyBlogsRedirect, csrfMiddleware],
}))
