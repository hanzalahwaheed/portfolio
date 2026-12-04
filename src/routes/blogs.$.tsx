import { createFileRoute, redirect } from "@tanstack/react-router"

export const Route = createFileRoute("/blogs/$")({
  beforeLoad: ({ location, params }) => {
    throw redirect({
      href: `/writing/${params._splat}${location.searchStr}${location.hash}`,
      statusCode: 301,
    })
  },
})
