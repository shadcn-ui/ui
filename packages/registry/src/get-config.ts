import path from "path"
import { getProjectInfo } from "@/src/get-project-info"
import { highlighter } from "@/src/highlighter"
import { createJsonConfigExplorer } from "@/src/json-config"
import { parsePresetStyle, type PresetBase } from "@/src/preset/preset"
import { BUILTIN_REGISTRIES } from "@/src/registry/constants"
import {
  configSchema,
  rawConfigSchema,
  workspaceConfigSchema,
} from "@/src/registry/schema"
import { resolveImportWithMetadata } from "@/src/resolve-import"
import fg from "fast-glob"
import { loadConfig, type ConfigLoaderSuccessResult } from "tsconfig-paths"
import { z } from "zod"

export const DEFAULT_STYLE = "default"
export const DEFAULT_COMPONENTS = "@/components"
export const DEFAULT_UTILS = "@/lib/utils"
export const DEFAULT_TAILWIND_CSS = "app/globals.css"
export const DEFAULT_TAILWIND_CONFIG = "tailwind.config.js"
export const DEFAULT_TAILWIND_BASE_COLOR = "slate"

export const explorer = createJsonConfigExplorer({
  filename: "components.json",
})

export type Config = z.infer<typeof configSchema>

export async function getConfig(cwd: string) {
  const config = await getRawConfig(cwd)

  if (!config) {
    return null
  }

  if (!config.iconLibrary) {
    config.iconLibrary = config.style === "new-york" ? "radix" : "lucide"
  }

  return await resolveConfigPaths(cwd, config)
}

export async function resolveConfigPaths(
  cwd: string,
  config: z.infer<typeof rawConfigSchema>
) {
  config.registries = {
    ...BUILTIN_REGISTRIES,
    ...(config.registries || {}),
  }

  const tsConfig = await loadConfig(cwd)

  if (tsConfig.resultType === "failed") {
    throw new Error(
      `Failed to load ${config.tsx ? "tsconfig" : "jsconfig"}.json. ${
        tsConfig.message ?? ""
      }`.trim()
    )
  }

  // Resolve the primary aliases first so fallbacks can reuse their results.
  const resolvedUtils = await resolveAliasPath(
    "utils",
    config.aliases["utils"],
    cwd,
    tsConfig
  )
  const resolvedComponents = await resolveAliasPath(
    "components",
    config.aliases["components"],
    cwd,
    tsConfig
  )
  const resolvedUi = config.aliases["ui"]
    ? await resolveAliasPath("ui", config.aliases["ui"], cwd, tsConfig)
    : path.resolve(resolvedComponents ?? cwd, "ui")
  const resolvedLib = config.aliases["lib"]
    ? await resolveAliasPath("lib", config.aliases["lib"], cwd, tsConfig)
    : path.resolve(resolvedUtils ?? cwd, "..")
  const resolvedHooks = config.aliases["hooks"]
    ? await resolveAliasPath("hooks", config.aliases["hooks"], cwd, tsConfig)
    : path.resolve(resolvedComponents ?? cwd, "..", "hooks")

  assertResolvedAliases(cwd, {
    components: resolvedComponents,
    utils: resolvedUtils,
    ui: resolvedUi,
    lib: resolvedLib,
    hooks: resolvedHooks,
  })

  const resolvedRegistryPaths = await resolveRegistryConfigPaths(
    cwd,
    config,
    tsConfig,
    {
      components: resolvedComponents!,
      utils: resolvedUtils!,
      ui: resolvedUi!,
      lib: resolvedLib!,
      hooks: resolvedHooks!,
    }
  )

  return configSchema.parse({
    ...config,
    resolvedPaths: {
      cwd,
      tailwindConfig: config.tailwind.config
        ? path.resolve(cwd, config.tailwind.config)
        : "",
      tailwindCss: path.resolve(cwd, config.tailwind.css),
      utils: resolvedUtils,
      components: resolvedComponents,
      ui: resolvedUi,
      // TODO: Make this configurable.
      // For now, we assume the lib and hooks directories are one level up from the components directory.
      lib: resolvedLib,
      hooks: resolvedHooks,
    },
    ...(Object.keys(resolvedRegistryPaths).length > 0
      ? { resolvedRegistryPaths }
      : {}),
  })
}

export async function resolveRegistryConfigPaths(
  cwd: string,
  config: Pick<z.infer<typeof rawConfigSchema>, "aliases" | "registries">,
  tsConfig?: Pick<ConfigLoaderSuccessResult, "absoluteBaseUrl" | "paths">,
  baseResolved?: Record<"components" | "utils" | "ui" | "lib" | "hooks", string>
) {
  const resolvedRegistryPaths: NonNullable<Config["resolvedRegistryPaths"]> = {}

  if (!config.registries) {
    return resolvedRegistryPaths
  }

  let loadedTsConfig = tsConfig
  const basePaths = baseResolved

  for (const [registryName, registryConfig] of Object.entries(
    config.registries
  )) {
    if (
      typeof registryConfig === "string" ||
      !registryConfig.aliases ||
      Object.keys(registryConfig.aliases).length === 0
    ) {
      continue
    }

    if (!loadedTsConfig) {
      const result = loadConfig(cwd)
      if (result.resultType === "failed") {
        throw new Error(
          `Failed to load tsconfig/jsconfig.json. ${result.message ?? ""}`.trim()
        )
      }
      loadedTsConfig = result
    }

    const registryAliases = registryConfig.aliases
    const resolvedUtils = registryAliases.utils
      ? await resolveAliasPath(
          "utils",
          registryAliases.utils,
          cwd,
          loadedTsConfig
        )
      : (basePaths?.utils ?? null)
    const resolvedComponents = registryAliases.components
      ? await resolveAliasPath(
          "components",
          registryAliases.components,
          cwd,
          loadedTsConfig
        )
      : (basePaths?.components ?? null)
    const resolvedUi = registryAliases.ui
      ? await resolveAliasPath("ui", registryAliases.ui, cwd, loadedTsConfig)
      : !config.aliases.ui && registryAliases.components
        ? path.resolve(resolvedComponents ?? cwd, "ui")
        : (basePaths?.ui ?? path.resolve(resolvedComponents ?? cwd, "ui"))
    const resolvedLib = registryAliases.lib
      ? await resolveAliasPath("lib", registryAliases.lib, cwd, loadedTsConfig)
      : !config.aliases.lib && registryAliases.utils
        ? path.resolve(resolvedUtils ?? cwd, "..")
        : (basePaths?.lib ?? path.resolve(resolvedUtils ?? cwd, ".."))
    const resolvedHooks = registryAliases.hooks
      ? await resolveAliasPath(
          "hooks",
          registryAliases.hooks,
          cwd,
          loadedTsConfig
        )
      : (basePaths?.hooks ??
        path.resolve(resolvedComponents ?? cwd, "..", "hooks"))

    assertResolvedAliases(
      cwd,
      {
        components: resolvedComponents,
        utils: resolvedUtils,
        ui: resolvedUi,
        lib: resolvedLib,
        hooks: resolvedHooks,
      },
      registryName
    )

    resolvedRegistryPaths[registryName] = {
      components: resolvedComponents!,
      utils: resolvedUtils!,
      ui: resolvedUi!,
      lib: resolvedLib!,
      hooks: resolvedHooks!,
    }
  }

  return resolvedRegistryPaths
}

export function hasRegistryAliases(config: Config, registry?: string) {
  if (!registry || !config?.registries) {
    return false
  }

  const registryConfig = config.registries[registry]
  return (
    typeof registryConfig === "object" &&
    registryConfig !== null &&
    !!registryConfig.aliases &&
    Object.keys(registryConfig.aliases).length > 0
  )
}

export function resolveConfigForRegistry(
  config: Config,
  registry?: string
): Config {
  if (!registry) {
    return config
  }

  const registryConfig = config.registries?.[registry]
  const registryAliases =
    typeof registryConfig === "object" && registryConfig !== null
      ? registryConfig.aliases
      : undefined
  const registryResolvedPaths = config.resolvedRegistryPaths?.[registry]

  if (!registryAliases && !registryResolvedPaths) {
    return config
  }

  return {
    ...config,
    aliases: {
      ...config.aliases,
      ...(registryAliases ?? {}),
    },
    resolvedPaths: {
      ...config.resolvedPaths,
      ...(registryResolvedPaths ?? {}),
    },
  }
}

async function resolveAliasPath(
  aliasKey: "components" | "utils" | "ui" | "lib" | "hooks",
  alias: string,
  cwd: string,
  tsConfig: Pick<ConfigLoaderSuccessResult, "absoluteBaseUrl" | "paths">
) {
  const resolved = await resolveImportWithMetadata(alias, {
    ...tsConfig,
    cwd,
  })

  if (!resolved?.path) {
    return null
  }

  if (alias.startsWith("#") && resolved.path === path.resolve(cwd, alias)) {
    return null
  }

  // For non-utils alias keys backed by package imports or workspace exports,
  // strip directory-level artifacts so the resolved path points at the
  // directory root rather than a specific file.
  if (
    aliasKey !== "utils" &&
    (resolved.source === "package_imports" ||
      resolved.source === "workspace_package_exports")
  ) {
    // Exact aliases (e.g. `#hooks` → `./src/hooks/index.ts`) should resolve
    // to the directory root.
    if (
      !resolved.matchedAlias.includes("*") &&
      /\/index\.[^/]+$/.test(resolved.path)
    ) {
      return path.dirname(resolved.path)
    }

    // Wildcard aliases with explicit extensions (e.g. `#components/*` →
    // `./src/components/*.tsx`) should strip the source extension so `ui`
    // resolves to `/src/components/ui` instead of `/src/components/ui.tsx`.
    if (resolved.matchedAlias.includes("*") && /\.[^/]+$/.test(resolved.path)) {
      return resolved.path.replace(/\.[^/]+$/, "")
    }
  }

  return resolved.path
}

function assertResolvedAliases(
  cwd: string,
  resolvedAliases: Record<
    "components" | "utils" | "ui" | "lib" | "hooks",
    string | null
  >,
  registryName?: string
) {
  const missingAliases = ["components", "ui", "lib", "hooks", "utils"].filter(
    (key) => !resolvedAliases[key as keyof typeof resolvedAliases]
  )

  if (!missingAliases.length) {
    return
  }

  const registryScope = registryName
    ? ` for registry ${highlighter.info(registryName)}`
    : ""

  throw new Error(
    [
      `Could not resolve the following aliases${registryScope} in ${highlighter.info(cwd)}: ${highlighter.info(
        missingAliases.join(", ")
      )}.`,
      `Configure path aliases in ${highlighter.info(
        "tsconfig.json"
      )} or imports in ${highlighter.info(
        "package.json"
      )} for this workspace and try again.`,
    ].join("\n")
  )
}

export async function getRawConfig(
  cwd: string
): Promise<z.infer<typeof rawConfigSchema> | null> {
  try {
    const configResult = await explorer.search(cwd)

    if (!configResult) {
      return null
    }

    const config = rawConfigSchema.parse(configResult.config)

    if (config.registries) {
      for (const registryName of Object.keys(config.registries)) {
        if (registryName in BUILTIN_REGISTRIES) {
          throw new Error(
            `"${registryName}" is a built-in registry and cannot be overridden.`
          )
        }
      }
    }

    return config
  } catch (error) {
    const componentPath = `${cwd}/components.json`
    if (error instanceof Error && error.message.includes("reserved registry")) {
      throw error
    }
    throw new Error(
      `Invalid configuration found in ${highlighter.info(componentPath)}.`
    )
  }
}

// Note: we can check for -workspace.yaml or "workspace" in package.json.
// Since cwd is not necessarily the root of the project.
// We'll instead check if ui aliases resolve to a different root.
export async function getWorkspaceConfig(config: Config) {
  const resolvedAliases: Record<string, Config> = {}

  for (const key of Object.keys(config.aliases)) {
    if (!isAliasKey(key, config)) {
      continue
    }

    const resolvedPath = config.resolvedPaths[key]
    const packageRoot = await findPackageRoot(
      config.resolvedPaths.cwd,
      resolvedPath
    )

    if (!packageRoot) {
      resolvedAliases[key] = config
      continue
    }

    const workspaceConfig = await getConfig(packageRoot)

    if (!workspaceConfig) {
      throw new Error(
        [
          `Could not load the workspace config in ${highlighter.info(packageRoot)}.`,
          `Add ${highlighter.info(
            "components.json"
          )} to this workspace and configure its path aliases or package imports, then try again.`,
        ].join("\n")
      )
    }

    resolvedAliases[key] = workspaceConfig
  }

  const result = workspaceConfigSchema.safeParse(resolvedAliases)
  if (!result.success) {
    return null
  }

  return result.data
}

export async function findPackageRoot(cwd: string, resolvedPath: string) {
  const commonRoot = findCommonRoot(cwd, resolvedPath)
  const relativePath = path.relative(commonRoot, resolvedPath)

  const packageRoots = await fg.glob("**/package.json", {
    cwd: commonRoot,
    deep: 3,
    ignore: ["**/node_modules/**", "**/dist/**", "**/build/**", "**/public/**"],
    suppressErrors: true,
  })

  const matchingPackageRoot = packageRoots
    .map((pkgPath) => path.dirname(pkgPath))
    .find((pkgDir) => relativePath.startsWith(pkgDir))

  return matchingPackageRoot ? path.join(commonRoot, matchingPackageRoot) : null
}

function isAliasKey(
  key: string,
  config: Config
): key is keyof Config["aliases"] {
  return Object.keys(config.resolvedPaths)
    .filter((key) => key !== "utils")
    .includes(key)
}

export function findCommonRoot(cwd: string, resolvedPath: string) {
  const parts1 = cwd.split(path.sep)
  const parts2 = resolvedPath.split(path.sep)
  const commonParts = []

  for (let i = 0; i < Math.min(parts1.length, parts2.length); i++) {
    if (parts1[i] !== parts2[i]) {
      break
    }
    commonParts.push(parts1[i])
  }

  return commonParts.join(path.sep)
}

// TODO: Cache this call.
export async function getTargetStyleFromConfig(cwd: string, fallback: string) {
  const projectInfo = await getProjectInfo(cwd)
  return projectInfo?.tailwindVersion === "v4" ? "new-york-v4" : fallback
}

export function getBase(style: string | undefined): PresetBase {
  // An undefined style means no existing config, so default to base.
  // Any defined style, including empty and unprefixed legacy values
  // (new-york, new-york-v4, default), stays radix.
  if (style === undefined) {
    return "base"
  }

  return parsePresetStyle(style).base ?? "radix"
}

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P]
}

// Useful for universal registry items that bypass framework detection.
export function createConfig(partial?: DeepPartial<Config>): Config {
  const defaultConfig: Config = {
    resolvedPaths: {
      cwd: process.cwd(),
      tailwindConfig: "",
      tailwindCss: "",
      utils: "",
      components: "",
      ui: "",
      lib: "",
      hooks: "",
    },
    style: "",
    tailwind: {
      config: "",
      css: "",
      baseColor: "",
      cssVariables: false,
    },
    rsc: false,
    tsx: true,
    aliases: {
      components: "",
      utils: "",
    },
    registries: {
      ...BUILTIN_REGISTRIES,
    },
  }

  if (partial) {
    return {
      ...defaultConfig,
      ...partial,
      resolvedPaths: {
        ...defaultConfig.resolvedPaths,
        ...(partial.resolvedPaths || {}),
      },
      tailwind: {
        ...defaultConfig.tailwind,
        ...(partial.tailwind || {}),
      },
      aliases: {
        ...defaultConfig.aliases,
        ...(partial.aliases || {}),
      },
      registries: {
        ...defaultConfig.registries,
        ...(partial.registries || {}),
      },
      ...(partial.resolvedRegistryPaths
        ? {
            resolvedRegistryPaths: partial.resolvedRegistryPaths as NonNullable<
              Config["resolvedRegistryPaths"]
            >,
          }
        : {}),
    }
  }

  return defaultConfig
}
