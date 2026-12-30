import { Config } from "@/src/get-config"
import {
  buildHeadersFromRegistryConfig,
  buildUrlFromRegistryConfig,
  resolveRegistryUrl,
} from "@/src/registry/builder"
import {
  getRegistryTokenFromContext,
  isNamespaceUrl,
  setRegistryHeaders,
  setRegistryTokens,
} from "@/src/registry/context"
import { isUrl } from "@/src/registry/utils"

const TOKEN_PARAM = "token"
const ITEM_MARKER = "__registry_item__"
const HIDDEN_TRAVERSAL_PATTERN = /%(?:25|2f|5c)|(?:\.|%2e){2};/i

export function authenticateRegistryUrl(itemUrl: string, config?: Config) {
  const url = resolveRegistryUrl(itemUrl)
  // A URL built from a namespace already carries that registry's credentials.
  if (isNamespaceUrl(url)) {
    return url
  }

  // Some servers read these as `../`, which would escape the folder.
  if (HIDDEN_TRAVERSAL_PATTERN.test(new URL(url).pathname)) {
    return url
  }

  const registry = findRegistryForUrl(url, config)
  const hasHeaders = Object.keys(registry?.headers ?? {}).length > 0
  if (!registry || (!hasHeaders && !registry.params.length)) {
    const token = getRegistryTokenFromContext(url)
    return token ? addMissingParams(url, [[TOKEN_PARAM, token]]) : url
  }

  const authenticatedUrl = addMissingParams(url, registry.params)
  if (hasHeaders) {
    setRegistryHeaders({ [authenticatedUrl]: registry.headers })
  }
  return authenticatedUrl
}

// Another origin or folder may have another owner, so it never gets the token.
export function inheritRegistryToken(
  itemUrl: string,
  dependencies: string[] = []
) {
  const url = resolveRegistryUrl(itemUrl)
  const parent = new URL(url)
  const token =
    parent.searchParams.get(TOKEN_PARAM) ?? getRegistryTokenFromContext(url)
  // Dependencies of a configured registry get its credentials from the config.
  if (!token || isNamespaceUrl(url)) {
    return
  }

  const folder = parent.pathname.slice(0, parent.pathname.lastIndexOf("/") + 1)
  const dependencyUrls = dependencies.filter(isUrl).filter((dependency) => {
    const { origin, pathname } = new URL(dependency)
    return origin === parent.origin && pathname.startsWith(folder)
  })

  setRegistryTokens(
    Object.fromEntries(
      dependencyUrls.map((dependency) => [
        resolveRegistryUrl(dependency),
        token,
      ])
    )
  )
}

function findRegistryForUrl(itemUrl: string, config?: Config) {
  const url = new URL(itemUrl)

  const matches = Object.values(config?.registries ?? {}).flatMap(
    (registry) => {
      const template = buildUrlFromRegistryConfig(ITEM_MARKER, registry, config)
      if (!isUrl(template)) {
        return []
      }

      const { origin, pathname, searchParams } = new URL(template)
      const [prefix, suffix] = pathname.split(ITEM_MARKER)
      const isMatch =
        suffix !== undefined &&
        origin === url.origin &&
        url.pathname.length > prefix.length + suffix.length &&
        url.pathname.startsWith(prefix) &&
        url.pathname.endsWith(suffix) &&
        Array.from(searchParams).every(
          ([key, value]) => (url.searchParams.get(key) ?? value) === value
        )

      return isMatch
        ? [
            {
              registry,
              searchParams,
              pathLength: (prefix + suffix).length,
              sharedParams: Array.from(searchParams.keys()).filter((key) =>
                url.searchParams.has(key)
              ).length,
            },
          ]
        : []
    }
  )

  const [match] = matches.sort(
    (a, b) => b.pathLength - a.pathLength || b.sharedParams - a.sharedParams
  )
  if (!match) {
    return null
  }

  return {
    headers: buildHeadersFromRegistryConfig(match.registry),
    params: Array.from(match.searchParams).filter(([, value]) => value),
  }
}

function addMissingParams(itemUrl: string, params: [string, string][]) {
  const { searchParams } = new URL(itemUrl)
  const missing = params.filter(([key]) => !searchParams.has(key))
  if (!missing.length) {
    return itemUrl
  }

  const url = new URL(itemUrl)
  missing.forEach(([key, value]) => url.searchParams.append(key, value))
  return url.toString()
}
