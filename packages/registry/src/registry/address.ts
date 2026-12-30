import type { Config } from "@/src/get-config"
import { RegistryValidationError } from "@/src/registry/errors"
import {
  isGitHubOwner,
  isGitHubRepo,
  isValidGitHubRef,
  resolveGitHubRegistrySource,
} from "@/src/registry/github-source"
import { parseRegistryAndItemFromString } from "@/src/registry/parser"
import { isLocalFile, isUrl } from "@/src/registry/utils"

export {
  isGitHubRegistrySource,
  resolveGitHubRegistrySource,
  type ResolvedGitHubRegistrySource,
} from "@/src/registry/github-source"

export type ResolvedItemAddress =
  | {
      scheme: "shadcn"
      item: string
    }
  | {
      scheme: "namespace"
      namespace: string
      item: string
    }
  | {
      scheme: "url"
      url: string
    }
  | {
      scheme: "file"
      path: string
    }
  | {
      scheme: "github"
      owner: string
      repo: string
      item: string
      ref?: string
    }

export function resolveItemAddress(address: string) {
  if (isUrl(address)) {
    return {
      scheme: "url",
      url: address,
    } satisfies ResolvedItemAddress
  }

  if (isLocalFile(address)) {
    return {
      scheme: "file",
      path: address,
    } satisfies ResolvedItemAddress
  }

  const { registry, item } = parseRegistryAndItemFromString(address)
  if (registry) {
    return {
      scheme: "namespace",
      namespace: registry,
      item,
    } satisfies ResolvedItemAddress
  }

  const githubAddress = resolveGitHubItemAddress(address)
  if (githubAddress) {
    return githubAddress
  }

  return {
    scheme: "shadcn",
    item: address,
  } satisfies ResolvedItemAddress
}

export function isGitHubItemAddress(address: string) {
  return resolveItemAddress(address).scheme === "github"
}

export function resolveGitHubNamespace(
  namespace: string | null,
  config?: Partial<Config>
) {
  const registry = namespace ? config?.registries?.[namespace] : undefined
  return typeof registry === "string"
    ? resolveGitHubRegistrySource(registry)
    : null
}

// Rewrites `@acme/button` to `acme/ui/button` when `@acme` points at a GitHub
// registry. Any other address is returned as is.
export function expandGitHubNamespace(
  address: string,
  config?: Partial<Config>
) {
  const { registry, item } = parseRegistryAndItemFromString(address)
  const source = resolveGitHubNamespace(registry, config)
  if (!source) {
    return address
  }

  if (item.startsWith("#")) {
    throw new RegistryValidationError(`Missing item name in "${address}".`)
  }

  const itemAddress = `${source.owner}/${source.repo}/${item}`
  return source.ref && !item.includes("#")
    ? `${itemAddress}#${source.ref}`
    : itemAddress
}

function resolveGitHubItemAddress(address: string) {
  const hashIndex = address.indexOf("#")
  const source = hashIndex === -1 ? address : address.slice(0, hashIndex)
  const ref = hashIndex === -1 ? undefined : address.slice(hashIndex + 1)
  const parts = source.split("/")

  if (parts.length < 3) {
    return null
  }

  const [owner, repo, ...itemParts] = parts
  if (!isGitHubOwner(owner) || !isGitHubRepo(repo)) {
    return null
  }

  const item = itemParts.join("/")
  if (!item) {
    return null
  }

  if (ref !== undefined && !isValidGitHubRef(ref)) {
    throw new RegistryValidationError(
      `Invalid GitHub ref in item address "${address}".`,
      {
        context: {
          address,
          ref,
        },
        suggestion:
          "Use a non-empty branch, tag, or commit SHA without whitespace, control characters or leading dashes.",
      }
    )
  }

  return {
    scheme: "github",
    owner,
    repo,
    item,
    ref,
  } satisfies Extract<ResolvedItemAddress, { scheme: "github" }>
}
