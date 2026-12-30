import { Config } from "@/src/get-config"
import { BUILTIN_REGISTRIES } from "@/src/registry/constants"
import {
  getRegistryItemKey,
  getRegistryItemSource,
  type RegistryItemSource,
} from "@/src/registry/dependency-auth"
import { RegistryNotConfiguredError } from "@/src/registry/errors"
import { parseRegistryAndItemFromString } from "@/src/registry/parser"
import { fetchRegistryItems } from "@/src/registry/resolver"
import { isUrl } from "@/src/registry/utils"

// Recursively discovers all registry namespaces including nested ones.
export async function resolveRegistryNamespaces(
  components: string[],
  config: Config
) {
  const discoveredNamespaces = new Set<string>()
  const visitedItems = new Set<string>()
  const itemsToProcess: {
    address: string
    source?: RegistryItemSource | null
  }[] = components.map((address) => ({ address }))

  while (itemsToProcess.length > 0) {
    const { address: currentItem, source } = itemsToProcess.shift()!

    const key = getRegistryItemKey(currentItem, source)
    if (visitedItems.has(key)) {
      continue
    }
    visitedItems.add(key)

    const { registry } = parseRegistryAndItemFromString(currentItem)
    if (registry && !BUILTIN_REGISTRIES[registry]) {
      discoveredNamespaces.add(registry)
    }

    try {
      const [item] = await fetchRegistryItems([currentItem], config, {
        useCache: true,
        source,
      })

      if (item?.registryDependencies) {
        for (const dep of item.registryDependencies) {
          const { registry: depRegistry } = parseRegistryAndItemFromString(dep)
          if (depRegistry && !BUILTIN_REGISTRIES[depRegistry]) {
            discoveredNamespaces.add(depRegistry)
          }

          itemsToProcess.push({
            address: dep,
            source: isUrl(dep)
              ? getRegistryItemSource(
                  dep,
                  config,
                  source ?? getRegistryItemSource(currentItem, config)
                )
              : undefined,
          })
        }
      }
    } catch (error) {
      // If a registry is not configured, we still track it.
      if (error instanceof RegistryNotConfiguredError) {
        const { registry } = parseRegistryAndItemFromString(currentItem)
        if (registry && !BUILTIN_REGISTRIES[registry]) {
          discoveredNamespaces.add(registry)
        }
        continue
      }

      // For other errors (network, parsing, etc.), we skip this item
      // but continue processing others to discover as many namespaces as possible.
      continue
    }
  }

  return Array.from(discoveredNamespaces)
}
