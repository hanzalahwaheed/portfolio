import { createFileRoute, redirect } from "@tanstack/react-router"

export const Route = createFileRoute("/blogs/")({
  beforeLoad: ({ location }) => {
    throw redirect({
      href: `/writing${location.searchStr}${location.hash}`,
      statusCode: 301,
    })
  },
})
