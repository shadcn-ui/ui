import { AsyncLocalStorage } from "async_hooks"

interface RegistryContext {
  headers: Record<string, Record<string, string>>
  tokens: Record<string, string>
  // Namespace that each resolved URL was built from.
  urlNamespaces: Record<string, string>
  // Namespace of the items that depend on each URL, null when they disagree.
  parentNamespaces: Record<string, string | null>
  env?: NodeJS.ProcessEnv
  onGitHubAuthNotice?: (message: string) => void | Promise<void>
}

const registryContext = new AsyncLocalStorage<RegistryContext>()
const fallbackContext: RegistryContext = {
  headers: {},
  tokens: {},
  urlNamespaces: {},
  parentNamespaces: {},
}

export function withRegistryContext<T>(
  callback: () => T,
  options: {
    env?: NodeJS.ProcessEnv
    onGitHubAuthNotice?: (message: string) => void | Promise<void>
  } = {}
): T {
  const parentContext = registryContext.getStore()

  return registryContext.run(
    {
      headers: {},
      tokens: {},
      urlNamespaces: {},
      parentNamespaces: {},
      env: options.env ?? parentContext?.env,
      onGitHubAuthNotice:
        options.onGitHubAuthNotice ?? parentContext?.onGitHubAuthNotice,
    },
    callback
  )
}

export function setRegistryHeaders(
  headers: Record<string, Record<string, string>>
) {
  const context = registryContext.getStore() ?? fallbackContext

  // Merge new headers with existing ones to preserve headers for nested dependencies
  context.headers = { ...context.headers, ...headers }
}

export function getRegistryHeadersFromContext(
  url: string
): Record<string, string> {
  const context = registryContext.getStore() ?? fallbackContext

  return context.headers[url] || {}
}

export function setRegistryTokens(tokens: Record<string, string>) {
  const context = registryContext.getStore() ?? fallbackContext

  context.tokens = { ...context.tokens, ...tokens }
}

export function getRegistryTokenFromContext(url: string): string | undefined {
  const context = registryContext.getStore() ?? fallbackContext

  return context.tokens[url]
}

export function setUrlNamespace(url: string, namespace: string) {
  const context = registryContext.getStore() ?? fallbackContext

  context.urlNamespaces = { ...context.urlNamespaces, [url]: namespace }
}

export function getUrlNamespace(url: string): string | undefined {
  const context = registryContext.getStore() ?? fallbackContext

  return context.urlNamespaces[url]
}

export function addParentNamespace(url: string, namespace: string) {
  const context = registryContext.getStore() ?? fallbackContext
  const current = context.parentNamespaces[url]

  context.parentNamespaces = {
    ...context.parentNamespaces,
    [url]: current === undefined || current === namespace ? namespace : null,
  }
}

export function getParentNamespace(url: string) {
  const context = registryContext.getStore() ?? fallbackContext

  return context.parentNamespaces[url]
}

export function getRegistryEnvFromContext(key: string): string | undefined {
  const context = registryContext.getStore()

  return context?.env ? context.env[key] : process.env[key]
}

export function getGitHubAuthNoticeFromContext() {
  return registryContext.getStore()?.onGitHubAuthNotice
}

export function clearRegistryContext() {
  const context = registryContext.getStore() ?? fallbackContext

  context.headers = {}
  context.tokens = {}
  context.urlNamespaces = {}
  context.parentNamespaces = {}
}
