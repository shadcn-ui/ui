import { AsyncLocalStorage } from "async_hooks"

interface RegistryContext {
  headers: Record<string, Record<string, string>>
  tokens: Record<string, string>
  namespaceUrls: string[]
  env?: NodeJS.ProcessEnv
  onGitHubAuthNotice?: (message: string) => void | Promise<void>
}

const registryContext = new AsyncLocalStorage<RegistryContext>()
const fallbackContext: RegistryContext = {
  headers: {},
  tokens: {},
  namespaceUrls: [],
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
      namespaceUrls: [],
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

export function addNamespaceUrls(urls: string[]) {
  const context = registryContext.getStore() ?? fallbackContext

  context.namespaceUrls = [...context.namespaceUrls, ...urls]
}

export function isNamespaceUrl(url: string) {
  const context = registryContext.getStore() ?? fallbackContext

  return context.namespaceUrls.includes(url)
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
  context.namespaceUrls = []
}
