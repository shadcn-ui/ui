import { Config } from "@/src/get-config"
import {
  buildHeadersFromRegistryConfig,
  buildUrlFromRegistryConfig,
  resolveRegistryUrl,
} from "@/src/registry/builder"
import {
  addParentNamespace,
  getParentNamespace,
  getRegistryTokenFromContext,
  getUrlNamespace,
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
  if (getUrlNamespace(url)) {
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

// Remembers where the dependencies of an item come from, for when they are fetched.
export function inheritCredentials(
  itemUrl: string,
  dependencies: string[] = [],
  config?: Config,
  itemNamespace?: string | null
) {
  const url = resolveRegistryUrl(itemUrl)
  const dependencyUrls = dependencies.filter(isUrl).map(resolveRegistryUrl)

  const namespace =
    itemNamespace ??
    getUrlNamespace(url) ??
    findRegistryForUrl(url, config)?.namespace
  if (namespace) {
    dependencyUrls.forEach((dependency) =>
      addParentNamespace(dependency, namespace)
    )
  }

  const parent = new URL(url)
  const token =
    parent.searchParams.get(TOKEN_PARAM) ?? getRegistryTokenFromContext(url)
  // Dependencies of a configured registry get its credentials from the config.
  if (!token || getUrlNamespace(url)) {
    return
  }

  // Another origin or folder may have another owner, so it never gets the token.
  const folder = parent.pathname.slice(0, parent.pathname.lastIndexOf("/") + 1)
  const ownedUrls = dependencyUrls.filter((dependency) => {
    const { origin, pathname } = new URL(dependency)
    return origin === parent.origin && pathname.startsWith(folder)
  })
  setRegistryTokens(
    Object.fromEntries(ownedUrls.map((dependency) => [dependency, token]))
  )
}

function findRegistryForUrl(itemUrl: string, config?: Config) {
  const matches = Object.entries(config?.registries ?? {}).flatMap(
    ([namespace, registry]) => {
      const template = buildUrlFromRegistryConfig(ITEM_MARKER, registry, config)
      const match = matchRegistryUrl(itemUrl, template)
      return match ? [{ ...match, namespace, registry }] : []
    }
  )

  const [closest] = matches.sort(
    (a, b) => b.pathLength - a.pathLength || b.sharedParams - a.sharedParams
  )
  const candidates = matches
    .filter(
      (match) =>
        match.pathLength === closest.pathLength &&
        match.sharedParams === closest.sharedParams
    )
    .map(({ namespace, registry, params }) => ({
      namespace,
      headers: buildHeadersFromRegistryConfig(registry),
      params: params.filter(([, value]) => value),
    }))

  // Registries can share a URL and differ only by credentials. Never guess.
  const parentNamespace = getParentNamespace(itemUrl)
  const credentials = candidates.map(({ headers, params }) =>
    JSON.stringify([headers, params])
  )
  return (
    candidates.find(({ namespace }) => namespace === parentNamespace) ??
    (new Set(credentials).size === 1 ? candidates[0] : null)
  )
}

function matchRegistryUrl(itemUrl: string, template: string) {
  if (!isUrl(template)) {
    return null
  }

  const url = new URL(itemUrl)
  const { origin, pathname, searchParams } = new URL(template)
  const [prefix, suffix] = pathname.split(ITEM_MARKER)
  const params = Array.from(searchParams)
  const isMatch =
    suffix !== undefined &&
    origin === url.origin &&
    url.pathname.length > prefix.length + suffix.length &&
    url.pathname.startsWith(prefix) &&
    url.pathname.endsWith(suffix) &&
    params.every(
      ([key, value]) => (url.searchParams.get(key) ?? value) === value
    )
  if (!isMatch) {
    return null
  }

  return {
    params,
    pathLength: prefix.length + suffix.length,
    sharedParams: params.filter(([key]) => url.searchParams.has(key)).length,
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
