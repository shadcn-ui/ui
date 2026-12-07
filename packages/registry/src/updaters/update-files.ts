import { existsSync, promises as fs, statSync } from "fs"
import path, { basename } from "path"
import { rewriteImportDeclarationSources } from "@/src/codemod/import-declarations"
import { isContentSame } from "@/src/compare"
import {
  findExistingEnvFile,
  getNewEnvKeys,
  isEnvFile,
  mergeEnvContent,
  parseEnvContent,
} from "@/src/env-helpers"
import { Config, resolveConfigForRegistry } from "@/src/get-config"
import { getProjectInfo, ProjectInfo } from "@/src/get-project-info"
import { highlighter } from "@/src/highlighter"
import { logger } from "@/src/logger"
import { resolvePackageImport } from "@/src/package-imports"
import { getRegistryBaseColor } from "@/src/registry/api"
import {
  RegistryItem,
  registryResolvedItemsTreeSchema,
} from "@/src/registry/schema"
import { findCommonRoot, resolveFilePath } from "@/src/resolve-file-path"
import {
  isLocalAliasImport,
  resolveImportWithMetadata,
} from "@/src/resolve-import"
import { spinner } from "@/src/spinner"
import { transform } from "@/src/transformers"
import { transformAsChild } from "@/src/transformers/transform-aschild"
import { transformCleanup } from "@/src/transformers/transform-cleanup"
import { transformCssVars } from "@/src/transformers/transform-css-vars"
import { transformFont } from "@/src/transformers/transform-font"
import { transformIcons } from "@/src/transformers/transform-icons"
import { transformImport } from "@/src/transformers/transform-import"
import { transformMenu } from "@/src/transformers/transform-menu"
import { transformNext } from "@/src/transformers/transform-next"
import { transformRsc } from "@/src/transformers/transform-rsc"
import { transformRtl } from "@/src/transformers/transform-rtl"
import { transformTwPrefixes } from "@/src/transformers/transform-tw-prefix"
import prompts from "prompts"
import { loadConfig, type ConfigLoaderSuccessResult } from "tsconfig-paths"
import { z } from "zod"

export {
  findCommonRoot,
  resolveFilePath,
  resolveNestedFilePath,
  resolvePageTarget,
} from "@/src/resolve-file-path"

const CODE_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx"]
const NON_ALIAS_RESOLVED_PATH_KEYS = new Set(["tailwindConfig", "tailwindCss"])

type UpdateFile = NonNullable<
  z.infer<typeof registryResolvedItemsTreeSchema>["files"]
>[number]

export async function updateFiles(
  files: UpdateFile[] | RegistryItem["files"],
  config: Config,
  options: {
    overwrite?: boolean
    force?: boolean
    silent?: boolean
    interactive?: boolean
    rootSpinner?: ReturnType<typeof spinner>
    isRemote?: boolean
    isWorkspace?: boolean
    path?: string
    plannedFiles?: UpdateFile[] | RegistryItem["files"]
    supportedFontMarkers?: string[]
  }
) {
  if (!files?.length) {
    return {
      filesCreated: [],
      filesUpdated: [],
      filesSkipped: [],
    }
  }
  options = {
    overwrite: false,
    force: false,
    silent: false,
    interactive: true,
    isRemote: false,
    isWorkspace: false,
    ...options,
  }
  const filesCreatedSpinner = spinner(`Updating files.`, {
    silent: options.silent,
  })?.start()

  const [projectInfo, baseColor] = await Promise.all([
    getProjectInfo(config.resolvedPaths.cwd),
    config.tailwind.baseColor
      ? getRegistryBaseColor(config.tailwind.baseColor)
      : Promise.resolve(undefined),
  ])
  const tsConfig = loadConfig(config.resolvedPaths.cwd)
  const plannedFilePaths = getPlannedFilePaths(
    options.plannedFiles ?? files,
    config,
    {
      isSrcDir: projectInfo?.isSrcDir,
      framework: projectInfo?.framework.name,
      path: options.path,
    }
  )

  let filesCreated: string[] = []
  let filesUpdated: string[] = []
  let filesSkipped: string[] = []
  let envVarsAdded: string[] = []
  let envFile: string | null = null
  const fileConfigByPath = new Map<string, Config>()

  for (let index = 0; index < files.length; index++) {
    const file = files[index] as UpdateFile
    if (!file.content) {
      continue
    }

    const fileConfig = resolveConfigForRegistry(config, file.registry)

    let filePath = resolveFilePath(file, fileConfig, {
      isSrcDir: projectInfo?.isSrcDir,
      framework: projectInfo?.framework.name,
      commonRoot: findCommonRoot(
        files.map((f) => f.path),
        file.path
      ),
      path: options.path,
      fileIndex: index,
    })

    if (!filePath) {
      continue
    }

    const fileName = basename(file.path)
    const targetDir = path.dirname(filePath)

    if (!config.tsx) {
      filePath = filePath.replace(/\.tsx?$/, (match) =>
        match === ".tsx" ? ".jsx" : ".js"
      )
    }

    if (isEnvFile(filePath) && !existsSync(filePath)) {
      const alternativeEnvFile = findExistingEnvFile(targetDir)
      if (alternativeEnvFile) {
        filePath = alternativeEnvFile
      }
    }

    if (fileConfig !== config) {
      fileConfigByPath.set(
        path.relative(config.resolvedPaths.cwd, filePath),
        fileConfig
      )
    }

    const existingFile = existsSync(filePath)

    // TODO: revisit this when we implement utils transform instead of override.
    if (
      file.type === "registry:lib" &&
      basename(file.path) === "utils.ts" &&
      projectInfo?.framework.name === "laravel" &&
      existingFile
    ) {
      filesSkipped.push(path.relative(config.resolvedPaths.cwd, filePath))
      continue
    }

    if (existingFile && statSync(filePath).isDirectory()) {
      throw new Error(
        `Cannot write to ${filePath}: path exists and is a directory. Please provide a file path instead.`
      )
    }

    // Skip transformers for .env files to preserve exact content
    // Skip transformers for universal item files (registry:file and registry:item)
    // to preserve their original content as they're meant to be framework-agnostic
    const isUniversalItemFile =
      file.type === "registry:file" || file.type === "registry:item"
    const content =
      isEnvFile(filePath) || isUniversalItemFile
        ? file.content
        : await transform(
            {
              filename: file.path,
              raw: file.content,
              config: fileConfig,
              baseColor,
              transformJsx: !config.tsx,
              isRemote: options.isRemote,
              supportedFontMarkers: options.supportedFontMarkers,
            },
            [
              transformImport,
              transformRsc,
              transformCssVars,
              transformTwPrefixes,
              transformIcons,
              transformMenu,
              transformAsChild,
              transformRtl,
              ...(_isNext16Middleware(filePath, projectInfo, config)
                ? [transformNext]
                : []),
              transformFont,
              transformCleanup,
            ]
          )

    // Skip the file if it already exists and the content is the same.
    // Exception: Don't skip .env files as we merge content instead of replacing
    if (existingFile && !isEnvFile(filePath)) {
      const resolvedContent = await rewriteResolvedImportsInContent({
        config: fileConfig,
        baseConfig: config,
        content,
        filePaths: plannedFilePaths,
        projectInfo,
        resolvedPath: filePath,
        tsConfig,
      })
      const existingFileContent = await fs.readFile(filePath, "utf-8")

      if (
        isContentSame(existingFileContent, resolvedContent, {
          // Ignore import differences for workspace components.
          // TODO: figure out if we always want this.
          ignoreImports: options.isWorkspace,
        })
      ) {
        filesSkipped.push(path.relative(config.resolvedPaths.cwd, filePath))
        continue
      }
    }

    // Skip overwrite prompt for .env files - we'll handle them specially
    if (existingFile && !options.overwrite && !isEnvFile(filePath)) {
      if (!options.interactive) {
        filesSkipped.push(path.relative(config.resolvedPaths.cwd, filePath))
        continue
      }

      filesCreatedSpinner.stop()
      if (options.rootSpinner) {
        options.rootSpinner.stop()
      }
      const { overwrite } = await prompts({
        type: "confirm",
        name: "overwrite",
        message: `The file ${highlighter.info(
          fileName
        )} already exists. Would you like to overwrite?`,
        initial: false,
      })

      if (!overwrite) {
        filesSkipped.push(path.relative(config.resolvedPaths.cwd, filePath))
        if (options.rootSpinner) {
          options.rootSpinner.start()
        }
        continue
      }
      filesCreatedSpinner?.start()
      if (options.rootSpinner) {
        options.rootSpinner.start()
      }
    }

    if (_isNext16Middleware(filePath, projectInfo, config)) {
      filePath = filePath.replace(/middleware\.(ts|js)$/, "proxy.$1")
      if (fileConfig !== config) {
        fileConfigByPath.set(
          path.relative(config.resolvedPaths.cwd, filePath),
          fileConfig
        )
      }
    }

    if (!existsSync(targetDir)) {
      await fs.mkdir(targetDir, { recursive: true })
    }

    // Special handling for .env files - append only new keys
    if (isEnvFile(filePath) && existingFile) {
      const existingFileContent = await fs.readFile(filePath, "utf-8")
      const mergedContent = mergeEnvContent(existingFileContent, content)
      envVarsAdded = getNewEnvKeys(existingFileContent, content)
      envFile = path.relative(config.resolvedPaths.cwd, filePath)

      if (!envVarsAdded.length) {
        filesSkipped.push(path.relative(config.resolvedPaths.cwd, filePath))
        continue
      }

      await fs.writeFile(filePath, mergedContent, "utf-8")
      filesUpdated.push(path.relative(config.resolvedPaths.cwd, filePath))
      continue
    }

    await fs.writeFile(filePath, content, "utf-8")

    if (!existingFile) {
      filesCreated.push(path.relative(config.resolvedPaths.cwd, filePath))

      if (isEnvFile(filePath)) {
        envVarsAdded = Object.keys(parseEnvContent(content))
        envFile = path.relative(config.resolvedPaths.cwd, filePath)
      }
    } else {
      filesUpdated.push(path.relative(config.resolvedPaths.cwd, filePath))
    }
  }

  const allFiles = options.interactive
    ? [...filesCreated, ...filesUpdated, ...filesSkipped]
    : [...filesCreated, ...filesUpdated]
  const updatedFiles = await resolveImports(
    allFiles,
    config,
    plannedFilePaths,
    fileConfigByPath
  )

  filesUpdated.push(...updatedFiles)

  filesCreated = Array.from(new Set(filesCreated))
  filesUpdated = Array.from(
    new Set(filesUpdated.filter((file) => !filesCreated.includes(file)))
  )
  filesSkipped = Array.from(new Set(filesSkipped))

  const hasUpdatedFiles = filesCreated.length || filesUpdated.length
  if (!hasUpdatedFiles && !filesSkipped.length) {
    filesCreatedSpinner?.info("No files updated.")
  }

  if (filesCreated.length) {
    filesCreatedSpinner?.succeed(
      `Created ${filesCreated.length} ${
        filesCreated.length === 1 ? "file" : "files"
      }:`
    )
    if (!options.silent) {
      for (const file of filesCreated) {
        logger.log(`  - ${file}`)
      }
    }
  } else {
    filesCreatedSpinner?.stop()
  }

  if (filesUpdated.length) {
    spinner(
      `Updated ${filesUpdated.length} ${
        filesUpdated.length === 1 ? "file" : "files"
      }:`,
      {
        silent: options.silent,
      }
    )?.info()
    if (!options.silent) {
      for (const file of filesUpdated) {
        logger.log(`  - ${file}`)
      }
    }
  }

  if (filesSkipped.length) {
    spinner(
      `Skipped ${filesSkipped.length} ${
        filesSkipped.length === 1 ? "file" : "files"
      }: (files might be identical, use --overwrite to overwrite)`,
      {
        silent: options.silent,
      }
    )?.info()
    if (!options.silent) {
      for (const file of filesSkipped) {
        logger.log(`  - ${file}`)
      }
    }
  }

  if (envVarsAdded.length && envFile) {
    spinner(
      `Added the following variables to ${highlighter.info(envFile)}:`
    )?.info()
    if (!options.silent) {
      for (const key of envVarsAdded) {
        logger.log(`  ${highlighter.success("+")} ${key}`)
      }
    }
  }

  return {
    filesCreated,
    filesUpdated,
    filesSkipped,
  }
}

async function resolveImports(
  filePaths: string[],
  config: Config,
  plannedFilePaths: string[] = filePaths,
  fileConfigByPath?: Map<string, Config>
) {
  const projectInfo = await getProjectInfo(config.resolvedPaths.cwd)
  const tsConfig = loadConfig(config.resolvedPaths.cwd)
  const updatedFiles = []

  if (!projectInfo || tsConfig.resultType === "failed") {
    return []
  }

  for (const filepath of filePaths) {
    const resolvedPath = path.resolve(config.resolvedPaths.cwd, filepath)

    if (!existsSync(resolvedPath)) {
      continue
    }

    const content = await fs.readFile(resolvedPath, "utf-8")

    // ts-morph's SourceFile#getExtension() is ".d.ts" for a declaration file,
    // so those are skipped too.
    if (
      ![".tsx", ".ts", ".jsx", ".js"].includes(path.extname(resolvedPath)) ||
      /\.d\.ts$/i.test(resolvedPath)
    ) {
      continue
    }
    const fileConfig = fileConfigByPath?.get(filepath) ?? config
    const rewrittenContent = await rewriteResolvedImportsInContent({
      config: fileConfig,
      baseConfig: config,
      content,
      filePaths: plannedFilePaths,
      projectInfo,
      resolvedPath,
      tsConfig,
    })

    if (rewrittenContent === content) {
      continue
    }

    await fs.writeFile(resolvedPath, rewrittenContent, "utf-8")
    updatedFiles.push(filepath)
  }

  return updatedFiles
}

export function getPlannedFilePaths(
  files: UpdateFile[] | RegistryItem["files"],
  config: Config,
  options: {
    isSrcDir?: boolean
    framework?: ProjectInfo["framework"]["name"]
    path?: string
  }
) {
  return (files ?? [])
    .filter((file): file is UpdateFile => !!file?.content)
    .map((file, index) => {
      const fileConfig = resolveConfigForRegistry(config, file.registry)
      let filePath = resolveFilePath(file, fileConfig, {
        isSrcDir: options.isSrcDir,
        framework: options.framework,
        commonRoot: findCommonRoot(
          (files ?? []).map((entry) => entry.path),
          file.path
        ),
        path: options.path,
        fileIndex: index,
      })

      if (!filePath) {
        return null
      }

      if (!config.tsx) {
        filePath = filePath.replace(/\.tsx?$/, (match) =>
          match === ".tsx" ? ".jsx" : ".js"
        )
      }

      return path.relative(config.resolvedPaths.cwd, filePath)
    })
    .filter((filePath): filePath is string => !!filePath)
}

export async function rewriteResolvedImportsInContent({
  content,
  resolvedPath,
  filePaths,
  config,
  baseConfig,
  projectInfo,
  tsConfig,
}: {
  content: string
  resolvedPath: string
  filePaths: string[]
  config: Config
  baseConfig?: Config
  projectInfo: ProjectInfo | null
  tsConfig: ReturnType<typeof loadConfig>
  /** @deprecated Ignored: imports are no longer rewritten with ts-morph. */
  project?: unknown
}) {
  if (!projectInfo || tsConfig.resultType === "failed") {
    return content
  }

  const ext = path.extname(resolvedPath)
  if (![".tsx", ".ts", ".jsx", ".js"].includes(ext)) {
    return content
  }

  return rewriteImportDeclarationSources(content, async (moduleSpecifier) => {
    if (
      !isLocalAliasImport(moduleSpecifier, projectInfo.aliasPrefix ?? null) &&
      !isRegistryAliasOverrideImport(moduleSpecifier, config, baseConfig)
    ) {
      return undefined
    }

    const resolvedImportFilePath = await resolveImportFilePathForRewrite(
      moduleSpecifier,
      filePaths,
      config,
      tsConfig,
      baseConfig
    )

    if (!resolvedImportFilePath) {
      return undefined
    }

    const newImport = toAliasedImport(
      resolvedImportFilePath,
      config,
      projectInfo,
      resolvedPath,
      tsConfig,
      baseConfig
    )

    if (!newImport || newImport === moduleSpecifier) {
      return undefined
    }

    return newImport
  })
}

async function resolveImportFilePathForRewrite(
  moduleSpecifier: string,
  filePaths: string[],
  config: Config,
  tsConfig: Pick<ConfigLoaderSuccessResult, "absoluteBaseUrl" | "paths">,
  baseConfig?: Config
) {
  const probableImportFilePath = (
    await resolveImportWithMetadata(moduleSpecifier, {
      ...tsConfig,
      cwd: config.resolvedPaths.cwd,
    })
  )?.path

  const fallbackImportFilePath =
    !probableImportFilePath && !moduleSpecifier.startsWith(".")
      ? resolveImportFromConfiguredAliases(moduleSpecifier, config)
      : null

  const primaryProbablePath = probableImportFilePath ?? fallbackImportFilePath

  if (!primaryProbablePath) {
    return null
  }

  const exactMatch = resolveExactModuleByProbablePath(
    primaryProbablePath,
    filePaths,
    config
  )
  if (exactMatch) {
    return exactMatch
  }

  // If this file belongs to a registry with custom aliases, imports like
  // `@/components/ui/button` were rewritten to the registry's overridden alias
  // during transformImport. When the target does not exist under the registry's
  // root (e.g. a shared @shadcn dependency on disk), fall back to the project's
  // base alias root before doing a basename scan.
  if (baseConfig && baseConfig !== config) {
    const baseProbablePath = resolveFallbackProbablePathFromBaseConfig(
      moduleSpecifier,
      config,
      baseConfig
    )
    if (baseProbablePath) {
      const baseMatch = resolveExactModuleByProbablePath(
        baseProbablePath,
        filePaths,
        baseConfig
      )
      if (baseMatch) {
        return baseMatch
      }
    }
  }

  return resolveModuleByProbablePath(primaryProbablePath, filePaths, config)
}

function getEffectiveAliasValue(
  aliases: Config["aliases"] | undefined,
  key: "ui" | "components" | "hooks" | "lib" | "utils"
) {
  if (!aliases) {
    return undefined
  }
  if (aliases[key]) {
    return aliases[key]
  }
  if (key === "ui" && aliases.components) {
    return `${aliases.components}/ui`
  }
  return undefined
}

function isRegistryAliasOverrideImport(
  moduleSpecifier: string,
  config: Config,
  baseConfig?: Config
) {
  if (!baseConfig || baseConfig === config) {
    return false
  }

  for (const key of ["ui", "components", "hooks", "lib", "utils"] as const) {
    const alias = getEffectiveAliasValue(config.aliases, key)
    const baseAlias = getEffectiveAliasValue(baseConfig.aliases, key)
    if (!alias || alias === baseAlias) {
      continue
    }

    if (moduleSpecifier === alias || moduleSpecifier.startsWith(`${alias}/`)) {
      return true
    }
  }

  return false
}

function resolveFallbackProbablePathFromBaseConfig(
  moduleSpecifier: string,
  config: Config,
  baseConfig: Config
) {
  const overriddenEntries = (
    ["ui", "components", "hooks", "lib", "utils"] as const
  )
    .map((key) => ({
      key,
      alias: getEffectiveAliasValue(config.aliases, key),
      baseAlias: getEffectiveAliasValue(baseConfig.aliases, key),
      baseRootPath: baseConfig.resolvedPaths?.[key],
    }))
    .filter(
      (
        entry
      ): entry is {
        key: "ui" | "components" | "hooks" | "lib" | "utils"
        alias: string
        baseAlias: string | undefined
        baseRootPath: string
      } =>
        typeof entry.alias === "string" &&
        entry.alias !== entry.baseAlias &&
        typeof entry.baseRootPath === "string" &&
        entry.baseRootPath.length > 0
    )
    .sort((a, b) => b.alias.length - a.alias.length)

  for (const entry of overriddenEntries) {
    if (moduleSpecifier === entry.alias) {
      return entry.baseRootPath
    }

    if (moduleSpecifier.startsWith(`${entry.alias}/`)) {
      return path.join(
        entry.baseRootPath,
        moduleSpecifier.slice(entry.alias.length + 1)
      )
    }
  }

  return null
}

function resolveExactModuleByProbablePath(
  probableImportFilePath: string,
  files: string[],
  config: Config,
  extensions: string[] = [".tsx", ".ts", ".js", ".jsx", ".css"]
) {
  const cwd = path.normalize(config.resolvedPaths.cwd)
  const relativeFiles = files.map((f) => f.split(path.sep).join(path.posix.sep))
  const fileSet = new Set(relativeFiles)

  const extInPath = path.extname(probableImportFilePath)
  const hasExt = extInPath !== ""
  const absBase = hasExt
    ? probableImportFilePath.slice(0, -extInPath.length)
    : probableImportFilePath

  const relBaseRaw = path.relative(cwd, absBase)
  const relBase = relBaseRaw.split(path.sep).join(path.posix.sep)

  const tryExts = hasExt ? [extInPath] : extensions
  const candidates = new Set<string>()

  for (const e of tryExts) {
    const absCand = absBase + e
    const relCand = path.posix.normalize(path.relative(cwd, absCand))
    if (fileSet.has(relCand) || existsSync(absCand)) {
      candidates.add(relCand)
    }

    const absIdx = path.join(absBase, `index${e}`)
    const relIdx = path.posix.normalize(path.relative(cwd, absIdx))
    if (fileSet.has(relIdx) || existsSync(absIdx)) {
      candidates.add(relIdx)
    }
  }

  if (candidates.size === 0) {
    return null
  }

  return sortCandidates(Array.from(candidates), tryExts, relBase)[0]
}

/**
 * Given an absolute "probable" import path (no ext),
 * plus an array of absolute file paths you already know about,
 * return 0–N matches (best match first), and also check disk for any missing ones.
 */
export function resolveModuleByProbablePath(
  probableImportFilePath: string,
  files: string[],
  config: Config,
  extensions: string[] = [".tsx", ".ts", ".js", ".jsx", ".css"]
) {
  const cwd = path.normalize(config.resolvedPaths.cwd)

  const relativeFiles = files.map((f) => f.split(path.sep).join(path.posix.sep))
  const fileSet = new Set(relativeFiles)

  const extInPath = path.extname(probableImportFilePath)
  const hasExt = extInPath !== ""
  const absBase = hasExt
    ? probableImportFilePath.slice(0, -extInPath.length)
    : probableImportFilePath

  const relBaseRaw = path.relative(cwd, absBase)
  const relBase = relBaseRaw.split(path.sep).join(path.posix.sep)

  const tryExts = hasExt ? [extInPath] : extensions

  const candidates = new Set<string>()

  // Fast path: [base + ext] and [base/index + ext].
  for (const e of tryExts) {
    const absCand = absBase + e
    const relCand = path.posix.normalize(path.relative(cwd, absCand))
    if (fileSet.has(relCand) || existsSync(absCand)) {
      candidates.add(relCand)
    }

    const absIdx = path.join(absBase, `index${e}`)
    const relIdx = path.posix.normalize(path.relative(cwd, absIdx))
    if (fileSet.has(relIdx) || existsSync(absIdx)) {
      candidates.add(relIdx)
    }
  }

  // The exact path resolves, so don't let a same-named file elsewhere win.
  if (candidates.size > 0) {
    return sortCandidates(Array.from(candidates), tryExts, relBase)[0]
  }

  // Fallback: scan known files by basename.
  const name = path.basename(absBase)
  for (const f of relativeFiles) {
    if (tryExts.some((e) => f.endsWith(`/${name}${e}`))) {
      candidates.add(f)
    }
  }

  if (candidates.size === 0) return null

  return sortCandidates(Array.from(candidates), tryExts, relBase)[0]
}

// Sort by extension priority, then by a strong match on the base path.
function sortCandidates(candidates: string[], exts: string[], relBase: string) {
  return candidates.sort((a, b) => {
    const aExt = path.posix.extname(a)
    const bExt = path.posix.extname(b)
    const ord = exts.indexOf(aExt) - exts.indexOf(bExt)
    if (ord !== 0) return ord
    const aStrong = relBase && a.startsWith(relBase) ? -1 : 1
    const bStrong = relBase && b.startsWith(relBase) ? -1 : 1
    return aStrong - bStrong
  })
}

export function toAliasedImport(
  filePath: string,
  config: Config,
  projectInfo: ProjectInfo,
  importerPath?: string,
  tsConfig?: Pick<ConfigLoaderSuccessResult, "absoluteBaseUrl" | "paths">,
  baseConfig?: Config
): string | null {
  const abs = path.normalize(path.join(config.resolvedPaths.cwd, filePath))

  const rootConfig = baseConfig ?? config
  const aliasCandidates: Array<{
    aliasKey: string
    root: string
    aliasBase: string | null | undefined
    priority: number
  }> = []

  for (const [key, root] of Object.entries(config.resolvedPaths)) {
    if (!root || NON_ALIAS_RESOLVED_PATH_KEYS.has(key)) {
      continue
    }
    aliasCandidates.push({
      aliasKey: key,
      root,
      aliasBase:
        key === "cwd"
          ? projectInfo.aliasPrefix
          : config.aliases?.[key as keyof typeof config.aliases],
      priority: 0,
    })
  }

  if (baseConfig && baseConfig !== config) {
    for (const [key, root] of Object.entries(baseConfig.resolvedPaths)) {
      if (!root || key === "cwd" || NON_ALIAS_RESOLVED_PATH_KEYS.has(key)) {
        continue
      }
      aliasCandidates.push({
        aliasKey: key,
        root,
        aliasBase: baseConfig.aliases?.[key as keyof typeof baseConfig.aliases],
        priority: 1,
      })
    }
  }

  if (rootConfig.resolvedRegistryPaths) {
    for (const [registryName, regResolvedPaths] of Object.entries(
      rootConfig.resolvedRegistryPaths
    )) {
      const regEntry = rootConfig.registries?.[registryName]
      const regAliases =
        typeof regEntry === "object" && regEntry !== null
          ? regEntry.aliases
          : undefined

      for (const [key, root] of Object.entries(regResolvedPaths)) {
        if (!root) {
          continue
        }
        const mergedAliases: Config["aliases"] = {
          ...rootConfig.aliases,
          ...(regAliases ?? {}),
        }
        aliasCandidates.push({
          aliasKey: key,
          root,
          aliasBase: getEffectiveAliasValue(
            mergedAliases,
            key as "ui" | "components" | "hooks" | "lib" | "utils"
          ),
          priority: 2,
        })
      }
    }
  }

  // Find the longest matching alias root across config, baseConfig, and
  // configured registry aliases, e.g. key="ui", root="/…/vendor/acme/ui"
  // beats key="components", root="/…/components".
  const matches = aliasCandidates
    .filter(({ aliasKey, root, aliasBase, priority }) => {
      if (priority > 0 && !aliasBase) {
        return false
      }
      const normalizedRoot = path.normalize(root)

      if (abs === normalizedRoot) {
        // Only allow exact-equality match for true exact-key package imports
        // (e.g. `#utils` → `./src/lib/utils.ts`). Path-style aliases that
        // resolve through a wildcard (e.g. `#lib/utils` via `#lib/*`) must
        // fall back to the directory alias so the wildcard's emit-mode
        // (preserve/strip extension) is honored.
        if (
          aliasKey === "cwd" ||
          typeof aliasBase !== "string" ||
          !aliasBase.startsWith("#")
        ) {
          return true
        }
        const resolved = resolvePackageImport(
          aliasBase,
          config.resolvedPaths.cwd
        )
        return resolved !== null && !resolved.matchedAlias.includes("*")
      }

      return abs.startsWith(path.normalize(root + path.sep))
    })
    .sort((a, b) => b.root.length - a.root.length || a.priority - b.priority)

  if (matches.length === 0) {
    return null
  }
  const { aliasKey, root: rootDir, aliasBase } = matches[0]

  // The `cwd` match covers every file, so make the path relative to the
  // directory the alias prefix points at (e.g. `@/*` -> `resources/js/*`).
  // A root of `cwd` keeps the old behavior of stripping `/src` below.
  const aliasRoot =
    aliasKey === "cwd" ? getAliasRoot(rootConfig, projectInfo, tsConfig) : null
  const useAliasRoot =
    !!aliasRoot &&
    aliasRoot !== path.normalize(config.resolvedPaths.cwd) &&
    (abs === aliasRoot || abs.startsWith(aliasRoot + path.sep))

  let rel = path.relative(useAliasRoot ? aliasRoot! : rootDir, abs)
  rel = rel.split(path.sep).join("/")

  if (!aliasBase) {
    return null
  }

  if (aliasBase.startsWith("#")) {
    const packageImport = resolvePackageImport(
      aliasBase,
      config.resolvedPaths.cwd
    )

    if (packageImport) {
      return (
        toPackageImport(aliasBase, rel, packageImport) ??
        (importerPath ? toRelativeImport(importerPath, abs) : null)
      )
    }
  }

  // Strip code-file extensions, keep others (css, json, etc.).
  const ext = path.posix.extname(rel)
  const keepExt = CODE_EXTENSIONS.includes(ext) ? "" : ext
  let noExt = rel.slice(0, rel.length - ext.length)

  if (noExt.endsWith("/index")) {
    noExt = noExt.slice(0, -"/index".length)
  }

  let suffix = noExt === "" ? "" : `/${noExt}`

  // The alias already covers /src.
  if (!useAliasRoot) {
    suffix = suffix.replace("/src", "")
  }

  return `${aliasBase}${suffix}${keepExt}`
}

/**
 * The absolute directory that `<aliasPrefix>/*` points at, from tsconfig
 * paths when given, else inferred from the components.json aliases
 * (e.g. `@/components` -> `/app/resources/js/components` gives
 * `/app/resources/js`).
 */
function getAliasRoot(
  config: Config,
  projectInfo: ProjectInfo,
  tsConfig?: Pick<ConfigLoaderSuccessResult, "absoluteBaseUrl" | "paths">
) {
  const prefix = projectInfo.aliasPrefix
  if (!prefix) {
    return null
  }

  const target = tsConfig?.paths?.[`${prefix}/*`]?.[0]
  if (target && tsConfig?.absoluteBaseUrl && target.endsWith("/*")) {
    return path.normalize(
      path.resolve(tsConfig.absoluteBaseUrl, target.slice(0, -"/*".length))
    )
  }

  for (const [key, alias] of Object.entries(config.aliases ?? {})) {
    const root = config.resolvedPaths[key as keyof typeof config.resolvedPaths]
    if (typeof alias !== "string" || !alias.startsWith(`${prefix}/`) || !root) {
      continue
    }

    const aliasSuffix = path.normalize(alias.slice(prefix.length + 1))
    const normalizedRoot = path.normalize(root)
    if (normalizedRoot.endsWith(path.sep + aliasSuffix)) {
      return normalizedRoot.slice(0, -(aliasSuffix.length + 1))
    }
  }

  return null
}

function toPackageImport(
  aliasBase: string,
  relativePath: string,
  packageImport: ReturnType<typeof resolvePackageImport> extends infer T
    ? Exclude<T, null>
    : never
) {
  const ext = path.posix.extname(relativePath)
  const keepExt =
    CODE_EXTENSIONS.includes(ext) &&
    packageImport.emitMode === "strip_extension"
      ? ""
      : ext
  const normalizedRelativePath = relativePath
    ? relativePath.slice(0, relativePath.length - ext.length) + keepExt
    : ""

  if (!packageImport.matchedAlias.includes("*")) {
    return normalizedRelativePath === "" || normalizedRelativePath === "index"
      ? aliasBase
      : null
  }

  return normalizedRelativePath
    ? `${aliasBase}/${normalizedRelativePath}`
    : aliasBase
}

function resolveImportFromConfiguredAliases(
  moduleSpecifier: string,
  config: Config
) {
  const aliasEntries = getConfiguredAliasEntries(config)

  for (const entry of aliasEntries) {
    if (
      moduleSpecifier === entry.alias ||
      moduleSpecifier === entry.canonical
    ) {
      return entry.rootPath
    }

    if (moduleSpecifier.startsWith(`${entry.alias}/`)) {
      return path.join(
        entry.rootPath,
        moduleSpecifier.slice(entry.alias.length + 1)
      )
    }

    if (moduleSpecifier.startsWith(`${entry.canonical}/`)) {
      return path.join(
        entry.rootPath,
        moduleSpecifier.slice(entry.canonical.length + 1)
      )
    }
  }

  return null
}

function getConfiguredAliasEntries(config: Config) {
  return [
    {
      alias: config.aliases.ui,
      canonical: "@/components/ui",
      rootPath: config.resolvedPaths.ui,
    },
    {
      alias: config.aliases.components,
      canonical: "@/components",
      rootPath: config.resolvedPaths.components,
    },
    {
      alias: config.aliases.hooks,
      canonical: "@/hooks",
      rootPath: config.resolvedPaths.hooks,
    },
    {
      alias: config.aliases.lib,
      canonical: "@/lib",
      rootPath: config.resolvedPaths.lib,
    },
    {
      alias: config.aliases.utils,
      canonical: "@/lib/utils",
      rootPath: config.resolvedPaths.utils,
    },
  ]
    .filter(
      (
        entry
      ): entry is {
        alias: string
        canonical: string
        rootPath: string
      } => typeof entry.alias === "string" && typeof entry.rootPath === "string"
    )
    .sort(
      (a, b) =>
        b.alias.length - a.alias.length ||
        b.canonical.length - a.canonical.length
    )
}

function toRelativeImport(fromFilePath: string, targetFilePath: string) {
  let rel = path.relative(path.dirname(fromFilePath), targetFilePath)
  rel = rel.split(path.sep).join("/")

  const ext = path.posix.extname(rel)
  const keepExt = CODE_EXTENSIONS.includes(ext) ? "" : ext
  let noExt = rel.slice(0, rel.length - ext.length)

  if (noExt.endsWith("/index")) {
    noExt = noExt.slice(0, -"/index".length)
  }

  if (!noExt.startsWith(".")) {
    noExt = `./${noExt}`
  }

  return `${noExt}${keepExt}`
}

function _isNext16Middleware(
  filePath: string,
  projectInfo: ProjectInfo | null,
  config: Config
) {
  const isRootMiddleware =
    filePath === path.join(config.resolvedPaths.cwd, "middleware.ts") ||
    filePath === path.join(config.resolvedPaths.cwd, "middleware.js")

  const isNextJs =
    projectInfo?.framework.name === "next-app" ||
    projectInfo?.framework.name === "next-pages"

  if (!isRootMiddleware || !isNextJs || !projectInfo?.frameworkVersion) {
    return false
  }

  const majorVersion = parseInt(projectInfo.frameworkVersion.split(".")[0])
  const isNext16Plus = !isNaN(majorVersion) && majorVersion >= 16

  return isNext16Plus
}
