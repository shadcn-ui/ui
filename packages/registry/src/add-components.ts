import path from "path"
import { getSupportedFontMarkers } from "@/src/font-markers"
import {
  findCommonRoot,
  findPackageRoot,
  getConfig,
  getWorkspaceConfig,
  hasRegistryAliases,
  type Config,
} from "@/src/get-config"
import { getProjectTailwindVersionFromConfig } from "@/src/get-project-info"
import { isSafeTarget } from "@/src/is-safe-target"
import { logger } from "@/src/logger"
import { getRegistryItems } from "@/src/registry/api"
import { configWithDefaults } from "@/src/registry/config"
import { resolveRegistryTree } from "@/src/registry/resolver"
import {
  configSchema,
  registryItemFileSchema,
  registryItemSchema,
  workspaceConfigSchema,
} from "@/src/registry/schema"
import { spinner } from "@/src/spinner"
import { getTargetAliasKey, type TargetAliasKey } from "@/src/target-aliases"
import { updateCss } from "@/src/updaters/update-css"
import { updateDependencies } from "@/src/updaters/update-dependencies"
import { updateEnvVars } from "@/src/updaters/update-env-vars"
import { updateFiles } from "@/src/updaters/update-files"
import { massageTreeForFonts, updateFonts } from "@/src/updaters/update-fonts"
import { updateTailwindConfig } from "@/src/updaters/update-tailwind-config"
import { z } from "zod"

export interface AddComponentsOptions {
  overwrite?: boolean
  overwriteCssVars?: boolean
  silent?: boolean
  interactive?: boolean
  resolvedTree?: NonNullable<Awaited<ReturnType<typeof resolveRegistryTree>>>
  isNewProject?: boolean
  skipFonts?: boolean
  registryHeaders?: Record<string, Record<string, string>>
  path?: string
}

type AddWorkspaceComponentsOptions = AddComponentsOptions & {
  isRemote?: boolean
}

export async function addComponents(
  components: string[],
  config: Config,
  options: AddComponentsOptions
) {
  options = {
    overwrite: false,
    silent: false,
    interactive: true,
    isNewProject: false,
    ...options,
  }

  const workspaceConfig = await getWorkspaceConfig(config)
  if (
    workspaceConfig &&
    workspaceConfig.ui &&
    workspaceConfig.ui.resolvedPaths.cwd !== config.resolvedPaths.cwd
  ) {
    return await addWorkspaceComponents(components, config, workspaceConfig, {
      ...options,
      isRemote:
        components?.length === 1 && !!components[0].match(/\/chat\/b\//),
    })
  }

  return await addProjectComponents(components, config, {
    ...options,
    skipFonts: options.skipFonts,
  })
}

async function addProjectComponents(
  components: string[],
  config: z.infer<typeof configSchema>,
  options: AddComponentsOptions
) {
  if (!components.length) {
    return
  }

  let tree = await resolveAndValidateRegistryTree(components, config, options)

  const tailwindVersion = await getProjectTailwindVersionFromConfig(config)

  if (!options.skipFonts) {
    tree = await massageTreeForFonts(tree, config)
  }

  const supportedFontMarkers = getSupportedFontMarkers([tree])

  await updateDependencies(tree.dependencies, tree.devDependencies, config, {
    silent: options.silent,
    interactive: options.interactive,
  })

  await updateTailwindConfig(tree.tailwind?.config, config, {
    silent: options.silent,
    tailwindVersion,
  })

  await updateEnvVars(tree.envVars, config, {
    silent: options.silent,
  })

  if (!options.skipFonts) {
    await updateFonts(tree.fonts, config, {
      silent: options.silent,
    })
  }

  await updateFiles(tree.files, config, {
    overwrite: options.overwrite,
    silent: options.silent,
    interactive: options.interactive,
    path: options.path,
    supportedFontMarkers,
  })

  // Write CSS last so the file watcher triggers a rebuild
  // after all component files and dependencies are in place.
  const overwriteCssVars = await resolveOverwriteCssVars(
    tree,
    components,
    config,
    options.overwriteCssVars
  )
  await updateCss(tree.css, config, {
    silent: options.silent,
    cssVars: tree.cssVars,
    cleanupDefaultNextStyles: options.isNewProject,
    overwriteCssVars,
    tailwindVersion,
    tailwindConfig: tree.tailwind?.config,
  })

  if (tree.docs) {
    logger.info(tree.docs)
  }
}

async function addWorkspaceComponents(
  components: string[],
  config: z.infer<typeof configSchema>,
  workspaceConfig: z.infer<typeof workspaceConfigSchema>,
  options: AddWorkspaceComponentsOptions
) {
  if (!components.length) {
    return
  }

  let tree = await resolveAndValidateRegistryTree(components, config, options)

  const filesCreated: string[] = []
  const filesUpdated: string[] = []
  const filesSkipped: string[] = []

  const rootSpinner = spinner(`Installing components.`)?.start()

  // Process global updates for the main target.
  // These should typically go to the UI package in a workspace.
  const mainTargetConfig = workspaceConfig.ui
  const tailwindVersion =
    await getProjectTailwindVersionFromConfig(mainTargetConfig)
  const workspaceRoot = findCommonRoot(
    config.resolvedPaths.cwd,
    mainTargetConfig.resolvedPaths.ui
  )

  // Massage tree for fonts using the app config for framework detection.
  // This adds fontsource deps + CSS for non-Next, or next/font CSS vars for Next.
  tree = await massageTreeForFonts(tree, config)
  const supportedFontMarkers = getSupportedFontMarkers([tree])

  await updateDependencies(
    tree.dependencies,
    tree.devDependencies,
    mainTargetConfig,
    {
      silent: true,
      interactive: options.interactive,
    }
  )

  let tailwindConfigWarning: string | undefined
  if (tree.tailwind?.config) {
    tailwindConfigWarning = await updateTailwindConfig(
      tree.tailwind?.config,
      mainTargetConfig,
      {
        silent: true,
        tailwindVersion,
        workspaceRoot,
      }
    )
    // A skipped config is left as it was.
    if (!tailwindConfigWarning) {
      filesUpdated.push(
        path.relative(
          workspaceRoot,
          mainTargetConfig.resolvedPaths.tailwindConfig
        )
      )
    }
  }

  if (tree.envVars) {
    await updateEnvVars(tree.envVars, mainTargetConfig, {
      silent: true,
    })
  }

  // Fonts modify the app's layout file (e.g. app/layout.tsx),
  // so we use the app config, not the UI workspace config.
  const fontsWarning = await updateFonts(tree.fonts, config, {
    silent: true,
  })

  type ResolvedFile = NonNullable<typeof tree.files>[number]
  const FILE_TYPE_TO_CONFIG_KEY: Record<string, TargetAliasKey> = {
    "registry:ui": "ui",
    "registry:hook": "hooks",
    "registry:lib": "lib",
  }
  const getTargetConfigKeyForFile = (file: ResolvedFile) => {
    return (
      getTargetAliasKey(file.target) ??
      FILE_TYPE_TO_CONFIG_KEY[file.type || "registry:ui"] ??
      "components"
    )
  }
  const withRegistryOverrides = (target: Config): Config => {
    if (!config.resolvedRegistryPaths || target === config) {
      return target
    }

    return {
      ...target,
      registries: {
        ...target.registries,
        ...config.registries,
      },
      resolvedRegistryPaths: {
        ...target.resolvedRegistryPaths,
        ...config.resolvedRegistryPaths,
      },
    }
  }
  const getTargetConfigForKey = (configKey: TargetAliasKey) => {
    const target =
      configKey && workspaceConfig[configKey]
        ? workspaceConfig[configKey]
        : config
    return withRegistryOverrides(target)
  }
  const resolveTargetConfigForFile = async (
    file: ResolvedFile,
    targetKey: TargetAliasKey
  ): Promise<Config> => {
    if (file.registry && hasRegistryAliases(config, file.registry)) {
      const regEntry = config.registries?.[file.registry]
      const regAliases =
        typeof regEntry === "object" && regEntry !== null
          ? regEntry.aliases
          : undefined
      const hasOverrideForKey =
        Boolean(regAliases?.[targetKey]) ||
        (targetKey === "ui" &&
          !config.aliases.ui &&
          Boolean(regAliases?.components))

      if (hasOverrideForKey) {
        const regResolvedPath =
          config.resolvedRegistryPaths?.[file.registry]?.[targetKey]
        if (!regResolvedPath) {
          return config
        }

        const pkgRoot = await findPackageRoot(
          config.resolvedPaths.cwd,
          regResolvedPath
        )
        if (!pkgRoot) {
          return config
        }

        const matchingWorkspaceConfig =
          Object.values(workspaceConfig).find(
            (ws) => ws.resolvedPaths.cwd === pkgRoot
          ) ?? (await getConfig(pkgRoot))
        if (!matchingWorkspaceConfig) {
          return config
        }

        return withRegistryOverrides(matchingWorkspaceConfig)
      }
    }

    return getTargetConfigForKey(targetKey)
  }

  const fileTargetConfigs = new Map<ResolvedFile, Config>()
  const filesByTarget = new Map<
    string,
    { targetConfig: Config; files: ResolvedFile[] }
  >()

  for (const file of tree.files ?? []) {
    const targetKey = getTargetConfigKeyForFile(file)
    const targetConfig = await resolveTargetConfigForFile(file, targetKey)
    fileTargetConfigs.set(file, targetConfig)
    const groupKey = `${targetConfig.resolvedPaths.cwd}::${targetKey}`
    if (!filesByTarget.has(groupKey)) {
      filesByTarget.set(groupKey, { targetConfig, files: [] })
    }
    filesByTarget.get(groupKey)!.files.push(file)
  }

  for (const { targetConfig, files: targetFiles } of Array.from(
    filesByTarget.values()
  )) {
    const plannedFiles = (tree.files ?? []).filter((file) => {
      const fileTargetConfig = fileTargetConfigs.get(file)

      return (
        fileTargetConfig?.resolvedPaths.cwd === targetConfig.resolvedPaths.cwd
      )
    })

    const typeWorkspaceRoot = findCommonRoot(
      config.resolvedPaths.cwd,
      targetConfig.resolvedPaths.ui || targetConfig.resolvedPaths.cwd
    )
    const packageRoot =
      (await findPackageRoot(
        typeWorkspaceRoot,
        targetConfig.resolvedPaths.cwd
      )) ?? targetConfig.resolvedPaths.cwd

    const files = await updateFiles(targetFiles, targetConfig, {
      overwrite: options.overwrite,
      silent: true,
      interactive: options.interactive,
      rootSpinner,
      isRemote: options.isRemote,
      isWorkspace: true,
      path: options.path,
      plannedFiles,
      supportedFontMarkers,
    })

    filesCreated.push(
      ...files.filesCreated.map((file) =>
        path.relative(typeWorkspaceRoot, path.join(packageRoot, file))
      )
    )
    filesUpdated.push(
      ...files.filesUpdated.map((file) =>
        path.relative(typeWorkspaceRoot, path.join(packageRoot, file))
      )
    )
    filesSkipped.push(
      ...files.filesSkipped.map((file) =>
        path.relative(typeWorkspaceRoot, path.join(packageRoot, file))
      )
    )
  }

  // Write CSS last so the file watcher triggers a rebuild
  // after all component files and dependencies are in place.
  const overwriteCssVars = await resolveOverwriteCssVars(
    tree,
    components,
    config,
    options.overwriteCssVars
  )
  await updateCss(tree.css, mainTargetConfig, {
    silent: true,
    cssVars: tree.cssVars,
    overwriteCssVars,
    tailwindVersion,
    tailwindConfig: tree.tailwind?.config,
  })
  if (tree.cssVars || tree.css) {
    filesUpdated.push(
      path.relative(workspaceRoot, mainTargetConfig.resolvedPaths.tailwindCss)
    )
  }

  rootSpinner?.succeed()

  const dedupedCreated = Array.from(new Set(filesCreated)).sort()
  const dedupedUpdated = Array.from(
    new Set(filesUpdated.filter((file) => !filesCreated.includes(file)))
  ).sort()
  const dedupedSkipped = Array.from(new Set(filesSkipped)).sort()

  const hasUpdatedFiles = dedupedCreated.length || dedupedUpdated.length
  if (!hasUpdatedFiles && !dedupedSkipped.length) {
    spinner(`No files updated.`, {
      silent: options.silent,
    })?.info()
  }

  if (dedupedCreated.length) {
    spinner(
      `Created ${dedupedCreated.length} ${
        dedupedCreated.length === 1 ? "file" : "files"
      }:`,
      {
        silent: options.silent,
      }
    )?.succeed()
    for (const file of dedupedCreated) {
      logger.log(`  - ${file}`)
    }
  }

  if (dedupedUpdated.length) {
    spinner(
      `Updated ${dedupedUpdated.length} ${
        dedupedUpdated.length === 1 ? "file" : "files"
      }:`,
      {
        silent: options.silent,
      }
    )?.info()
    for (const file of dedupedUpdated) {
      logger.log(`  - ${file}`)
    }
  }

  if (dedupedSkipped.length) {
    spinner(
      `Skipped ${dedupedSkipped.length} ${
        dedupedSkipped.length === 1 ? "file" : "files"
      }: (use --overwrite to overwrite)`,
      {
        silent: options.silent,
      }
    )?.info()
    for (const file of dedupedSkipped) {
      logger.log(`  - ${file}`)
    }
  }

  if (tailwindConfigWarning && !options.silent) {
    logger.warn(tailwindConfigWarning)
  }

  if (fontsWarning && !options.silent) {
    logger.warn(fontsWarning)
  }

  if (tree.docs) {
    logger.info(tree.docs)
  }
}

async function resolveAndValidateRegistryTree(
  components: string[],
  config: z.infer<typeof configSchema>,
  options: AddComponentsOptions
) {
  const registrySpinner = spinner(`Checking registry.`, {
    silent: options.silent,
  })?.start()
  const tree =
    options.resolvedTree ??
    (await resolveRegistryTree(components, configWithDefaults(config)))

  if (!tree) {
    registrySpinner?.fail()
    throw new Error("Failed to fetch components from registry.")
  }

  try {
    validateFilesTarget(tree.files ?? [], config.resolvedPaths.cwd)
  } catch (error) {
    registrySpinner?.fail()
    throw error
  }

  registrySpinner?.succeed()

  return tree
}

async function resolveOverwriteCssVars(
  tree: NonNullable<Awaited<ReturnType<typeof resolveRegistryTree>>>,
  components: z.infer<typeof registryItemSchema>["name"][],
  config: z.infer<typeof configSchema>,
  overwriteCssVars?: boolean
) {
  if (!tree.cssVars || Object.keys(tree.cssVars).length === 0) {
    return undefined
  }

  return overwriteCssVars ?? shouldOverwriteCssVars(components, config)
}

async function shouldOverwriteCssVars(
  components: z.infer<typeof registryItemSchema>["name"][],
  config: z.infer<typeof configSchema>
) {
  const result = await getRegistryItems(components, { config })
  const payload = z.array(registryItemSchema).parse(result)

  return payload.some(
    (component) =>
      component.type === "registry:theme" ||
      component.type === "registry:style" ||
      component.type === "registry:font" ||
      component.type === "registry:base"
  )
}

export function validateFilesTarget(
  files: z.infer<typeof registryItemFileSchema>[],
  cwd: string
) {
  for (const file of files) {
    // `target` decides the write location when present; otherwise the path is
    // derived from `file.path` (see resolveFilePath in resolve-file-path.ts). Both
    // are registry-controlled, so validate whichever one is used.
    const locationField = file?.target ?? file?.path
    if (!locationField) {
      continue
    }

    if (!isSafeTarget(locationField, cwd)) {
      throw new Error(
        `We found an unsafe file path "${locationField}" in the registry item. Installation aborted.`
      )
    }
  }
}
