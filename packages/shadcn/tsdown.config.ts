import { defineConfig } from "tsdown"

export default defineConfig((options) => ({
  // Wipe dist for production builds, but preserve it during `--watch` so the
  // `dist/tailwind.css` artifact the app imports never vanishes at cold start.
  clean: !options.watch,
  dts: true,
  entry: [
    "src/index.ts",
    "src/registry/index.ts",
    "src/schema/index.ts",
    "src/mcp/index.ts",
    "src/utils/index.ts",
    "src/icons/index.ts",
    "src/preset/index.ts",
  ],
  format: ["esm"],
  sourcemap: false,
  minify: true,
  target: "esnext",
  outDir: "dist",
  treeshake: true,
  // Bundle @antfu/ni and its dependency tinyexec to avoid
  // module resolution failures with npx temporary installs.
  deps: {
    alwaysBundle: ["@antfu/ni", "tinyexec"],
  },
  copy: [{ from: "src/tailwind.css", to: "dist" }],
  outExtensions: () => ({ js: ".js", dts: ".d.ts" }),
}))
