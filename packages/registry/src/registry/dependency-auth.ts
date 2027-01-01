import { Config } from "@/src/get-config"
import {
  buildHeadersFromRegistryConfig,
  buildUrlAndHeadersForRegistryItem,
  buildUrlFromRegistryConfig,
  resolveRegistryUrl,
} from "@/src/registry/builder"
import { getRegistryEnvFromContext } from "@/src/registry/context"
import { parseRegistryAndItemFromString } from "@/src/registry/parser"
import { isUrl } from "@/src/registry/utils"
import { extractEnvVarsFromRegistryConfig } from "@/src/registry/validator"

const TOKEN_PARAM = "token"
const ITEM_MARKER = "__registry_item__"
// Some servers read these as `../`, which would escape the folder.
const HIDDEN_TRAVERSAL_PATTERN = /%(?:25|2f|5c)|(?:\.|%2e){2};/i

// Where an item is fetched from. Its dependencies use it to find their own.
export type RegistryItemSource = {
  url: string
  requestUrl: string
  headers: Record<string, string>
  namespace?: string
  token?: string
}

// Returns null for addresses that are not fetched from a registry URL.
export function getRegistryItemSource(
  address: string,
  config?: Config,
  parent?: RegistryItemSource | null
): RegistryItemSource | null {
  if (isUrl(address)) {
    return getUrlSource(resolveRegistryUrl(address), config, parent)
  }

  const resolved = config?.registries
    ? buildUrlAndHeadersForRegistryItem(address, config)
    : null
  if (!resolved) {
    return null
  }

  const url = resolveRegistryUrl(resolved.url)
  return {
    url,
    requestUrl: url,
    // A name such as `../other/item` leads out of the registry folder.
    headers: url === resolved.url ? resolved.headers : {},
    namespace: parseRegistryAndItemFromString(address).registry ?? undefined,
  }
}

// The same URL can be a different item for each registry it is requested from.
export function getRegistryItemKey(
  address: string,
  source?: RegistryItemSource | null
): string {
  return source ? JSON.stringify([source.requestUrl, source.headers]) : address
}

function getUrlSource(
  url: string,
  config?: Config,
  parent?: RegistryItemSource | null
): RegistryItemSource {
  const registry = findRegistryForUrl(url, config, parent?.namespace)
  const params = registry?.params ?? []
  const isParentRegistry = !registry || registry.namespace === parent?.namespace
  const token =
    new URL(url).searchParams.get(TOKEN_PARAM) ??
    (isParentRegistry ? getParentToken(url, parent) : undefined)
  const hasOwnToken = params.some(([key]) => key === TOKEN_PARAM)
  const tokenParams: [string, string][] =
    token && !hasOwnToken ? [[TOKEN_PARAM, token]] : []

  return {
    url,
    requestUrl: addMissingParams(url, [...params, ...tokenParams]),
    headers: registry?.headers ?? {},
    namespace: registry?.namespace,
    token,
  }
}

// Another origin, folder or registry may have another owner, so it never gets the token.
function getParentToken(itemUrl: string, parent?: RegistryItemSource | null) {
  if (!parent?.token) {
    return undefined
  }

  const url = new URL(itemUrl)
  const { origin, pathname } = new URL(parent.url)
  const folder = pathname.slice(0, pathname.lastIndexOf("/") + 1)
  return url.origin === origin &&
    url.pathname.startsWith(folder) &&
    !HIDDEN_TRAVERSAL_PATTERN.test(url.pathname.slice(folder.length))
    ? parent.token
    : undefined
}

function findRegistryForUrl(
  itemUrl: string,
  config?: Config,
  parentNamespace?: string
) {
  const matches = Object.entries(config?.registries ?? {}).flatMap(
    ([namespace, registry]) => {
      const template = buildUrlFromRegistryConfig(ITEM_MARKER, registry, config)
      const match = matchRegistryUrl(itemUrl, template)
      return match ? [{ ...match, namespace, registry }] : []
    }
  )

  const [closest] = matches.sort(
    (a, b) =>
      b.prefixLength - a.prefixLength ||
      b.suffixLength - a.suffixLength ||
      b.sharedParams - a.sharedParams
  )
  const candidates = matches
    .filter(
      (match) =>
        match.prefixLength === closest.prefixLength &&
        match.suffixLength === closest.suffixLength &&
        match.sharedParams === closest.sharedParams
    )
    .map(({ namespace, registry, params }) =>
      extractEnvVarsFromRegistryConfig(registry).every(
        getRegistryEnvFromContext
      )
        ? {
            namespace,
            headers: buildHeadersFromRegistryConfig(registry),
            params,
          }
        : { namespace, headers: {}, params: [] }
    )

  // Registries can share a URL and differ only by credentials. Never guess.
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
  const name = url.pathname.slice(
    prefix.length,
    url.pathname.length - (suffix?.length ?? 0)
  )
  const isMatch =
    suffix !== undefined &&
    origin === url.origin &&
    url.pathname.length > prefix.length + suffix.length &&
    !HIDDEN_TRAVERSAL_PATTERN.test(name) &&
    url.pathname.startsWith(prefix) &&
    url.pathname.endsWith(suffix) &&
    params.every(([key, value]) =>
      url.searchParams.getAll(key).every((current) => current === value)
    )
  if (!isMatch) {
    return null
  }

  return {
    params,
    prefixLength: prefix.length,
    suffixLength: suffix.length,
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
