import tsconfigPaths from "vite-tsconfig-paths"
import { configDefaults, defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    exclude: [
      ...configDefaults.exclude,
      "**/node_modules/**",
      "**/fixtures/**",
    ],
    testTimeout: 8000,
    ...(process.env.GITHUB_ACTIONS === "true" && {
      reporters: ["default", "github-actions", "json"],
      outputFile: { json: "registry-results.json" },
    }),
  },
  plugins: [
    tsconfigPaths({
      ignoreConfigErrors: true,
    }),
  ],
})
