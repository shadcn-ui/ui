import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

export default defineConfig({
  server: { host: "127.0.0.1" },
  resolve: {
    alias: {
      "@/app/(create)": fileURLToPath(
        new URL("./app/(app)/(create)", import.meta.url)
      ),
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  esbuild: { jsx: "automatic" },
  test: {
    include: ["registry/**/*.browser.test.tsx"],
    css: true,
    browser: {
      enabled: true,
      headless: true,
      provider: "playwright",
      instances: [{ browser: "chromium" }],
    },
  },
})
