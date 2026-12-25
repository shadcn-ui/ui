import { ensureRegistriesInConfig } from "@/src/utils/registries"
import { getConfig } from "@shadcn/registry/internal/get-config"
import { getRegistryItems } from "@shadcn/registry/internal/registry/api"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { view } from "./view"

const baseConfig = {
  $schema: "",
  style: "new-york",
  rsc: false,
  tsx: true,
  tailwind: {
    config: "",
    css: "",
    baseColor: "neutral",
    cssVariables: true,
    prefix: "",
  },
  aliases: {
    components: "@/components",
    ui: "@/components/ui",
    hooks: "@/hooks",
    lib: "@/lib",
    utils: "@/lib/utils",
  },
  registries: {},
  resolvedPaths: {
    cwd: "/tmp/test-project",
    tailwindConfig: "",
    tailwindCss: "",
    utils: "",
    components: "",
    lib: "",
    hooks: "",
    ui: "",
  },
}

const mockItems = [
  {
    name: "button",
    type: "registry:ui",
    files: [
      {
        path: "components/ui/button.tsx",
        content: "export const Button = () => null",
        type: "registry:ui",
      },
    ],
  },
]

vi.mock("fs-extra", () => ({
  default: {
    existsSync: vi.fn(() => false),
    readJson: vi.fn(),
  },
}))

vi.mock("@shadcn/registry/internal/env-loader", () => ({
  loadEnvFiles: vi.fn(),
}))

vi.mock("@shadcn/registry/internal/get-config", () => ({
  createConfig: vi.fn(() => baseConfig),
  getConfig: vi.fn(() => null),
}))

vi.mock("@/src/utils/registries", () => ({
  ensureRegistriesInConfig: vi.fn(() => ({
    config: baseConfig,
    newRegistries: [],
    discoveredRegistries: {},
    packageJsonRegistries: {},
  })),
}))

vi.mock("@shadcn/registry/internal/registry/validator", () => ({
  validateRegistryConfigForItems: vi.fn(),
}))

vi.mock("@shadcn/registry/internal/registry/api", () => ({
  getRegistryItems: vi.fn(() => mockItems),
}))

vi.mock("@shadcn/registry/internal/registry/context", () => ({
  clearRegistryContext: vi.fn(),
  withRegistryContext: vi.fn((callback: () => unknown) => callback()),
}))

vi.mock("@/src/utils/handle-error", () => ({
  handleError: vi.fn((error) => {
    throw error
  }),
}))

describe("view command", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("writes JSON through stdout and waits for the write before exiting", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {})
    let writeCompleted = false
    const stdout = vi
      .spyOn(process.stdout, "write")
      .mockImplementation(
        ((_chunk: string | Uint8Array, callback?: () => void) => {
          writeCompleted = true
          callback?.()
          return true
        }) as typeof process.stdout.write
      )
    const exit = vi.spyOn(process, "exit").mockImplementation((code) => {
      // The exit must not race the write: by the time the command exits, the
      // stdout write callback has to have run.
      expect(writeCompleted).toBe(true)
      throw new Error(`process.exit:${code}`)
    })

    await expect(
      view.parseAsync(["@shadcn/button", "--cwd", "/tmp/test-project"], {
        from: "user",
      })
    ).rejects.toThrow("process.exit:0")

    expect(getRegistryItems).toHaveBeenCalledWith(["@shadcn/button"], {
      config: expect.any(Object),
    })
    expect(stdout).toHaveBeenCalledWith(
      `${JSON.stringify(mockItems, null, 2)}\n`,
      expect.any(Function)
    )
    expect(log).not.toHaveBeenCalledWith(JSON.stringify(mockItems, null, 2))

    stdout.mockRestore()
    log.mockRestore()
    exit.mockRestore()
  })
})
