# Hanzalah Waheed — portfolio

A personal portfolio and blog CMS. TanStack Start renders the pages and the server functions, Nitro deploys the build to Cloudflare Workers, and Cloudflare D1 with Drizzle ORM stores the posts.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
```

## Check it

```bash
npm run verify   # lint, typecheck, tests, format check
npm run build    # production build
```

`npm run verify` and `npm run build` run in CI on every push and pull request.

## Content

Site content lives in `src/config.ts`. Blog posts live in the `Post` table in D1 and are edited in the cookie-gated admin area at `/admin`.

## Stack

- TanStack Start, React 19, Vite 8, Tailwind CSS v4
- Drizzle ORM on Cloudflare D1
- Cloudflare Workers through the Nitro `cloudflare-module` preset

## License

[MIT](LICENSE)
