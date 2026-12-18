import { existsSync } from "fs"
import path from "path"
import { detect } from "@antfu/ni"

export type PackageManager = "yarn" | "pnpm" | "bun" | "npm" | "deno"

export async function getPackageManager(
  targetDir: string,
  { withFallback }: { withFallback?: boolean } = {
    withFallback: false,
  }
): Promise<PackageManager> {
  const packageManager = await detect({ programmatic: true, cwd: targetDir })

  if (packageManager === "yarn@berry") return "yarn"
  if (packageManager === "pnpm@6") return "pnpm"
  if (packageManager === "bun") return "bun"
  if (packageManager === "deno") {
    return getNodePackageManagerNextToDenoLock(targetDir) ?? "deno"
  }
  if (!withFallback) {
    return packageManager ?? "npm"
  }

  // Fallback to user agent if not detected.
  return getPackageManagerFromUserAgent() ?? "npm"
}

// Deno can write a deno.lock in a Node project (e.g. for Supabase edge
// functions), and deno.lock is detected before the Node lockfiles. If a Node
// lockfile sits next to the deno.lock, use that package manager instead.
const NODE_LOCKFILES: [string, PackageManager][] = [
  ["pnpm-lock.yaml", "pnpm"],
  ["yarn.lock", "yarn"],
  ["package-lock.json", "npm"],
  ["npm-shrinkwrap.json", "npm"],
]

function getNodePackageManagerNextToDenoLock(
  targetDir: string
): PackageManager | null {
  let directory = path.resolve(targetDir)

  while (true) {
    if (existsSync(path.join(directory, "deno.lock"))) {
      for (const [lockfile, packageManager] of NODE_LOCKFILES) {
        if (existsSync(path.join(directory, lockfile))) {
          return packageManager
        }
      }
      return null
    }

    const parent = path.dirname(directory)
    if (parent === directory) {
      return null
    }
    directory = parent
  }
}

export function getPackageManagerFromUserAgent(
  userAgent = process.env.npm_config_user_agent || ""
): PackageManager | null {
  if (userAgent.startsWith("yarn")) {
    return "yarn"
  }

  if (userAgent.startsWith("pnpm")) {
    return "pnpm"
  }

  if (userAgent.startsWith("bun")) {
    return "bun"
  }

  if (userAgent.startsWith("deno")) {
    return "deno"
  }

  if (userAgent.startsWith("npm")) {
    return "npm"
  }

  return null
}

export function getPackageRunnerCommand(packageManager: PackageManager | null) {
  if (packageManager === "pnpm") return "pnpm dlx"

  if (packageManager === "bun") return "bunx"

  return "npx"
}

export async function getPackageRunner(cwd: string) {
  const packageManager = await getPackageManager(cwd)

  return getPackageRunnerCommand(packageManager)
}
