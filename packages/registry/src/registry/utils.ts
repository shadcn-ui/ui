import { Config, resolveConfigForRegistry } from "@/src/get-config"
import { getProjectInfo } from "@/src/get-project-info"
import {
  registryItemFileSchema,
  registryItemSchema,
  registryResolvedItemsTreeSchema,
} from "@/src/registry/schema"
import { findCommonRoot, resolveFilePath } from "@/src/resolve-file-path"
import { z } from "zod"

type ResolvedRegistryItemFile = NonNullable<
  z.infer<typeof registryResolvedItemsTreeSchema>["files"]
>[number]

export {
  getDependencyFromModuleSpecifier,
  recursivelyResolveFileImports,
} from "@/src/registry/resolve-file-imports"

export function isUrl(path: string) {
  try {
    new URL(path)
    return true
  } catch (error) {
    return false
  }
}

export function isLocalFile(path: string) {
  return path.endsWith(".json") && !isUrl(path)
}

/**
 * Check if a registry item is universal (framework-agnostic).
 * A universal registry item must:
 * 1. Have type "registry:item" or "registry:file"
 * 2. If it has files, all files must have explicit targets and be type "registry:file" or "registry:item"
 * It can be installed without framework detection or a full project config.
 */
export function isUniversalRegistryItem(
  registryItem:
    | Pick<z.infer<typeof registryItemSchema>, "files" | "type">
    | null
    | undefined
): boolean {
  if (!registryItem) {
    return false
  }

  if (
    registryItem.type !== "registry:item" &&
    registryItem.type !== "registry:file"
  ) {
    return false
  }

  const files = registryItem.files ?? []

  return files.every(
    (file) =>
      !!file.target &&
      (file.type === "registry:file" || file.type === "registry:item")
  )
}

// Deduplicates files based on their resolved target paths.
// When multiple files resolve to the same target path, the last one wins.
export async function deduplicateFilesByTarget(
  filesArrays: Array<ResolvedRegistryItemFile[] | undefined>,
  config: Config
) {
  const flatFiles = filesArrays
    .flat()
    .filter((file): file is ResolvedRegistryItemFile => Boolean(file))
  const parsedFiles: ResolvedRegistryItemFile[] = flatFiles.map((file) => {
    const parsed = registryItemFileSchema.parse(file)
    return file.registry ? { ...parsed, registry: file.registry } : parsed
  })

  // Fallback to simple concatenation when we don't have complete config.
  if (!canDeduplicateFiles(config)) {
    return parsedFiles
  }

  const projectInfo = await getProjectInfo(config.resolvedPaths.cwd)
  const targetMap = new Map<string, ResolvedRegistryItemFile>()

  parsedFiles.forEach((file) => {
    const fileConfig = resolveConfigForRegistry(config, file.registry)
    const resolvedPath = resolveFilePath(file, fileConfig, {
      isSrcDir: projectInfo?.isSrcDir,
      framework: projectInfo?.framework.name,
      commonRoot: findCommonRoot(
        parsedFiles.map((f) => f.path),
        file.path
      ),
    })

    if (resolvedPath) {
      targetMap.set(resolvedPath, file)
    }
  })

  return Array.from(targetMap.values())
}

// Checks if the config has the minimum required paths for file deduplication.
export function canDeduplicateFiles(config: Config) {
  return !!(
    config?.resolvedPaths?.cwd &&
    (config?.resolvedPaths?.ui ||
      config?.resolvedPaths?.lib ||
      config?.resolvedPaths?.components ||
      config?.resolvedPaths?.hooks)
  )
}
