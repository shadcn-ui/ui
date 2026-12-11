import tsconfigPaths from "vite-tsconfig-paths"
import { configDefaults, defineConfig } from "vitest/config"

import { registrySourceAliases } from "./packages/registry/vitest.alias"

export default defineConfig({
  resolve: {
    alias: registrySourceAliases,
  },
  test: {
    exclude: [
      ...configDefaults.exclude,
      "**/node_modules/**",
      "**/fixtures/**",
      "**/templates/**",
      "**/packages/tests/**",
      // Browser-mode tests need a real browser; packages/react runs them via
      // `pnpm test:browser` (vitest.browser.config.ts), not in this Node run.
      "**/*.browser.test.*",
    ],
  },
  plugins: [
    tsconfigPaths({
      ignoreConfigErrors: true,
    }),
  ],
})
