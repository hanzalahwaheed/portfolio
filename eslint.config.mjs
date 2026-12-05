import js from "@eslint/js"
import tseslint from "typescript-eslint"

const eslintConfig = [
  {
    ignores: [
      "node_modules/**",
      ".tanstack/**",
      ".nitro/**",
      ".output/**",
      ".wrangler/**",
      "dist/**",
      "build/**",
      "portfolio-tanstack-template/**",
      "src/routeTree.gen.ts",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: {
        console: "readonly",
        document: "readonly",
        window: "readonly",
        localStorage: "readonly",
        navigator: "readonly",
        FormData: "readonly",
        File: "readonly",
        Response: "readonly",
        Request: "readonly",
        Headers: "readonly",
        Buffer: "readonly",
        process: "readonly",
        React: "readonly",
      },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "next", message: "This app runs on TanStack Start. Do not import Next.js modules." },
            { name: "next/image", message: "Use @/components/app-image." },
            { name: "next/link", message: "Use @/components/app-link." },
          ],
          patterns: [
            { group: ["next/*"], message: "This app runs on TanStack Start. Do not import Next.js modules." },
            {
              group: ["../*", "../../*", "../../../*"],
              message: "Import through the @/ alias instead of a parent-relative path.",
            },
            {
              group: ["**/admin-auth.server", "**/admin-auth.server.ts"],
              message:
                'Server-only helper. Load it with `await import("@/lib/admin-auth.server")` inside the handler so it stays out of client bundles.',
            },
          ],
        },
      ],
    },
  },
]

export default eslintConfig
