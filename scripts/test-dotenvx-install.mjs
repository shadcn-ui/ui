import assert from "node:assert/strict"
import { execFile, spawnSync } from "node:child_process"
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { createServer } from "node:http"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { promisify } from "node:util"

const exec = promisify(execFile)
if (process.argv[2] === "--env-probe") {
  await probeEnvironment(process.argv[3])
  process.exit(0)
}
const [artifactArg, manager = "npm"] = process.argv.slice(2)
assert(
  artifactArg,
  "Usage: node test-install.mjs <tarball-directory> [npm|pnpm]"
)
assert(["npm", "pnpm"].includes(manager))
const artifacts = path.resolve(artifactArg)
const tarballs = await readdir(artifacts)
const registryTar = tarballs.find((file) =>
  /^shadcn-registry-.*\.tgz$/.test(file)
)
const cliTar = tarballs.find((file) => /^shadcn-[0-9].*\.tgz$/.test(file))
assert(registryTar && cliTar, "Both packed workspace packages are required")
const cwd = await mkdtemp(path.join(tmpdir(), "shadcn-install-"))
const cleanEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) => !/^(DOTENV|SHADCN_INSTALL_TEST)/.test(key)
  )
)
const token = "registry-test-token"
const fixtures = [
  {
    name: "Classic",
    key: "97a94aed74de8dae17c28ce1784ea81511d99a309e27d077da9beb15e9f435d0",
    value:
      "encrypted:BCldJzgqNRGWwh8EGk2cXXr36dDgov4Epkumz+5isj8t+CQPRtb+3BhZ0fgTP+ZsMAreeSsQiQwdln6EEAAQNttVhtwZVYcn0og65HjvvxY4URe/+LqJ4crAqVay9WLdkYsKgToB0JSj2v9wwUVcPOJE2f4=",
  },
  {
    name: "v3",
    key: "DOTENV-PRIVATE-KEY-3-SECP256K1-33c8916c1c683740dfcac9ec59a1a6ac175fe34fa9c9be955a2a0e92e814f122",
    value:
      "DOTENV-CIPHERTEXT-3-SECP256K1-AES256GCM-0253cbda2a-BHWRuUSIh271fuThyyviKCw9ZCwvdqtsCCJ3KUpSPCFX2xdSfY783b3QG0qYqkfmHFPW/XntfKV+est0iiXh/MA/cC5igfn6KjVuURBgal4vznap8ejedv11FCCB9CB6t2GCg2rk9EjWoV3ARhqHW6eVDF0=",
  },
]
let requests = 0
const server = createServer((req, res) => {
  res.setHeader("content-type", "application/json")
  if (req.headers.authorization !== `Bearer ${token}`) {
    res.writeHead(401).end("{}")
    return
  }
  requests++
  res.end(
    JSON.stringify({
      name: "smoke",
      type: "registry:file",
      files: [
        {
          path: "smoke.txt",
          type: "registry:file",
          target: "smoke.txt",
          content: "native-env-loading-ok",
        },
      ],
    })
  )
})

try {
  console.log(
    `Testing ${process.platform}/${process.arch}, Node ${process.version}, ${manager}`
  )
  await writeFile(
    path.join(cwd, "package.json"),
    JSON.stringify({
      private: true,
      ...(manager === "pnpm"
        ? {
            packageManager: "pnpm@10.33.4",
            // Both packages are unpublished. Force transitive resolution to the
            // registry tarball under test instead of the old version on npm.
            pnpm: {
              overrides: {
                "@shadcn/registry": `file:${path.join(artifacts, registryTar).replaceAll("\\", "/")}`,
              },
            },
          }
        : {}),
      dependencies: {
        "@shadcn/registry": `file:${path.join(artifacts, registryTar).replaceAll("\\", "/")}`,
        shadcn: `file:${path.join(artifacts, cliTar).replaceAll("\\", "/")}`,
      },
    })
  )
  const installArgs =
    manager === "npm" ? ["install", "--no-audit", "--no-fund"] : ["install"]
  const installed = spawnSync(manager, installArgs, {
    cwd,
    env: cleanEnv,
    stdio: "inherit",
    timeout: 300_000,
    shell: process.platform === "win32",
  })
  assert.ifError(installed.error)
  assert.equal(installed.status, 0, "Clean package installation must succeed")

  const require = createRequire(path.join(cwd, "package.json"))
  const cli = require.resolve("shadcn")
  // Exercise the package-manager-created CLI shim, not only a direct JS entry.
  const shim = path.join(
    cwd,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "shadcn.cmd" : "shadcn"
  )
  const version = spawnSync(shim, ["--version"], {
    cwd,
    env: cleanEnv,
    encoding: "utf8",
    shell: process.platform === "win32",
    timeout: 30_000,
  })
  assert.ifError(version.error)
  assert.equal(version.status, 0, version.stderr)
  const manifest = JSON.parse(
    await readFile(
      path.join(cwd, "node_modules", "shadcn", "package.json"),
      "utf8"
    )
  )
  assert.equal(version.stdout.trim(), manifest.version)
  console.log(`PASS: installed CLI shim reports ${version.stdout.trim()}`)

  // Windows locks loaded .node files. Exit the probe process before cleanup.
  const probe = spawnSync(
    process.execPath,
    [fileURLToPath(import.meta.url), "--env-probe", cwd],
    { cwd, env: cleanEnv, stdio: "inherit", timeout: 30_000 }
  )
  assert.ifError(probe.error)
  assert.equal(probe.status, 0, "Installed env-loader checks must pass")

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  await writeFile(
    path.join(cwd, "components.json"),
    JSON.stringify({
      style: "new-york",
      rsc: true,
      tsx: true,
      tailwind: {
        config: "",
        css: "app/globals.css",
        baseColor: "neutral",
        cssVariables: true,
      },
      aliases: { components: "@/components", utils: "@/lib/utils" },
      registries: {
        "@smoke": {
          url: `http://127.0.0.1:${server.address().port}/{name}.json`,
          headers: { Authorization: "Bearer ${SHADCN_INSTALL_TEST_TOKEN}" },
        },
      },
    })
  )
  for (const fixture of [{ name: "plaintext", value: token }, ...fixtures]) {
    const beforeRequests = requests
    await writeFile(
      path.join(cwd, ".env.local"),
      `SHADCN_INSTALL_TEST_TOKEN=${fixture.value}\n`
    )
    const env = {
      ...cleanEnv,
      ...(fixture.key ? { DOTENV_PRIVATE_KEY: fixture.key } : {}),
    }
    const result = await exec(
      process.execPath,
      [cli, "view", "@smoke/smoke", "--cwd", cwd],
      { cwd, env, timeout: 30_000 }
    )
    assert(
      result.stdout.includes("native-env-loading-ok"),
      result.stdout + result.stderr
    )
    assert(!result.stderr.includes("Failed to load env files"), result.stderr)
    assert(
      requests > beforeRequests,
      "The CLI must make an authenticated request"
    )
    console.log(
      `PASS: installed CLI authenticates registry using ${fixture.name} .env.local`
    )
  }
  assert(requests >= 3)
  console.log("PASS: all clean-install checks completed")
} finally {
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
  await rm(cwd, { recursive: true, force: true })
}

async function probeEnvironment(cwd) {
  const require = createRequire(path.join(cwd, "package.json"))
  const cli = require.resolve("shadcn")
  const cliRequire = createRequire(cli)
  const registryLoader = cliRequire.resolve(
    "@shadcn/registry/internal/env-loader"
  )
  const registryRequire = createRequire(registryLoader)
  assert.equal(
    registryRequire("@dotenvx/dotenvx/package.json").version,
    "3.0.0-rc2"
  )
  assert.equal(typeof registryRequire("@dotenvx/dotenvx").config, "function")
  console.log("PASS: installed dotenvx 3.0.0-rc2 native addon loads")

  const files = [
    ".env.local",
    ".env.development.local",
    ".env.development",
    ".env",
  ]
  for (const [index, file] of files.entries()) {
    await writeFile(
      path.join(cwd, file),
      `SHADCN_INSTALL_TEST_PRIORITY=${index}\nSHADCN_INSTALL_TEST_EXISTING=file\nSHADCN_INSTALL_TEST_FILE_${index}=loaded\n`
    )
  }
  const { loadEnvFiles } = await import(pathToFileURL(registryLoader).href)
  const before = process.env.SHADCN_INSTALL_TEST_PRIORITY
  const target = { SHADCN_INSTALL_TEST_EXISTING: "process" }
  assert.equal(await loadEnvFiles(cwd, { processEnv: target }), target)
  assert.equal(target.SHADCN_INSTALL_TEST_PRIORITY, "0")
  assert.equal(target.SHADCN_INSTALL_TEST_EXISTING, "process")
  for (let index = 0; index < files.length; index++)
    assert.equal(target[`SHADCN_INSTALL_TEST_FILE_${index}`], "loaded")
  assert.equal(process.env.SHADCN_INSTALL_TEST_PRIORITY, before)
  await writeFile(
    path.join(cwd, ".env.local"),
    "SHADCN_INSTALL_TEST_URL=https://${SHADCN_INSTALL_TEST_HOST}/registry\n"
  )
  const expanded = await loadEnvFiles(cwd, {
    processEnv: { SHADCN_INSTALL_TEST_HOST: "example.test" },
  })
  assert.equal(
    expanded.SHADCN_INSTALL_TEST_URL,
    "https://example.test/registry"
  )
  console.log(
    "PASS: all four env files, precedence, existing values, isolated processEnv, expansion"
  )
}
