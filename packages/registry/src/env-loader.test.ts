import { promises as fs } from "fs"
import { tmpdir } from "os"
import path from "path"
import { afterEach, describe, expect, it } from "vitest"

import { loadEnvFiles } from "./env-loader"

const TEST_ENV_KEY = "SHADCN_ENV_LOADER_TEST_TOKEN"
let testDirectory: string | undefined

afterEach(async () => {
  if (testDirectory) {
    await fs.rm(testDirectory, { recursive: true, force: true })
    testDirectory = undefined
  }
})

describe("loadEnvFiles", () => {
  it("can load project variables without mutating process.env", async () => {
    testDirectory = await fs.mkdtemp(path.join(tmpdir(), "shadcn-env-"))
    await fs.writeFile(
      path.join(testDirectory, ".env.local"),
      `${TEST_ENV_KEY}=project\n`,
      "utf8"
    )

    const originalValue = process.env[TEST_ENV_KEY]
    const processEnv = { ...process.env }
    const result = await loadEnvFiles(testDirectory, { processEnv })

    expect(result).toBe(processEnv)
    expect(result[TEST_ENV_KEY]).toBe("project")
    expect(process.env[TEST_ENV_KEY]).toBe(originalValue)
  })

  it("preserves existing values and env file priority", async () => {
    testDirectory = await fs.mkdtemp(path.join(tmpdir(), "shadcn-env-"))
    await fs.writeFile(
      path.join(testDirectory, ".env.local"),
      "LOCAL_PRIORITY=local\nEXISTING_VALUE=file\n",
      "utf8"
    )
    await fs.writeFile(
      path.join(testDirectory, ".env"),
      "LOCAL_PRIORITY=env\nFALLBACK_VALUE=env\n",
      "utf8"
    )

    const processEnv = {
      EXISTING_VALUE: "process",
    }
    const result = await loadEnvFiles(testDirectory, { processEnv })

    expect(result).toMatchObject({
      EXISTING_VALUE: "process",
      FALLBACK_VALUE: "env",
      LOCAL_PRIORITY: "local",
    })
  })

  it("expands variables from the supplied environment without leaking them", async () => {
    testDirectory = await fs.mkdtemp(path.join(tmpdir(), "shadcn-env-"))
    await fs.writeFile(
      path.join(testDirectory, ".env"),
      `${TEST_ENV_KEY}=https://${"${SHADCN_TEST_HOST}"}/registry\n`,
      "utf8"
    )

    const originalValue = process.env[TEST_ENV_KEY]
    const result = await loadEnvFiles(testDirectory, {
      processEnv: { SHADCN_TEST_HOST: "example.test" },
    })

    expect(result[TEST_ENV_KEY]).toBe("https://example.test/registry")
    expect(process.env[TEST_ENV_KEY]).toBe(originalValue)
  })

  // Synthetic fixtures and keys for checking compatibility with both formats.
  it.each([
    {
      format: "Classic",
      privateKey:
        "97a94aed74de8dae17c28ce1784ea81511d99a309e27d077da9beb15e9f435d0",
      ciphertext:
        "encrypted:BCldJzgqNRGWwh8EGk2cXXr36dDgov4Epkumz+5isj8t+CQPRtb+3BhZ0fgTP+ZsMAreeSsQiQwdln6EEAAQNttVhtwZVYcn0og65HjvvxY4URe/+LqJ4crAqVay9WLdkYsKgToB0JSj2v9wwUVcPOJE2f4=",
    },
    {
      format: "v3",
      privateKey:
        "DOTENV-PRIVATE-KEY-3-SECP256K1-33c8916c1c683740dfcac9ec59a1a6ac175fe34fa9c9be955a2a0e92e814f122",
      ciphertext:
        "DOTENV-CIPHERTEXT-3-SECP256K1-AES256GCM-0253cbda2a-BHWRuUSIh271fuThyyviKCw9ZCwvdqtsCCJ3KUpSPCFX2xdSfY783b3QG0qYqkfmHFPW/XntfKV+est0iiXh/MA/cC5igfn6KjVuURBgal4vznap8ejedv11FCCB9CB6t2GCg2rk9EjWoV3ARhqHW6eVDF0=",
    },
  ])(
    "decrypts $format values with a supplied private key",
    async ({ privateKey, ciphertext }) => {
      testDirectory = await fs.mkdtemp(path.join(tmpdir(), "shadcn-env-"))
      await fs.writeFile(
        path.join(testDirectory, ".env"),
        `${TEST_ENV_KEY}=${ciphertext}\n`,
        "utf8"
      )

      const originalValue = process.env[TEST_ENV_KEY]
      const result = await loadEnvFiles(testDirectory, {
        processEnv: { DOTENV_PRIVATE_KEY: privateKey },
      })

      expect(result[TEST_ENV_KEY]).toBe("registry-test-token")
      expect(process.env[TEST_ENV_KEY]).toBe(originalValue)
    }
  )
})
