import { createHash } from "crypto"
import { promises as fs } from "fs"
import { homedir } from "os"
import path from "path"
import { resolveRegistryUrl } from "@/src/registry/builder"
import { getRegistryHeadersFromContext } from "@/src/registry/context"
import type { RegistryItemSource } from "@/src/registry/dependency-auth"
import {
  RegistryFetchError,
  RegistryForbiddenError,
  RegistryGoneError,
  RegistryLocalFileError,
  RegistryNotFoundError,
  RegistryParseError,
  RegistryUnauthorizedError,
} from "@/src/registry/errors"
import { fetchWithProxy } from "@/src/registry/proxy"
import { registryItemSchema } from "@/src/registry/schema"
import { z } from "zod"

const registryCache = new Map<string, Promise<unknown>>()

export function clearRegistryCache() {
  registryCache.clear()
}

export async function fetchRegistry(
  paths: string[],
  options: {
    useCache?: boolean
    source?: RegistryItemSource | null
  } = {}
) {
  options = {
    useCache: true,
    ...options,
  }

  const results = await Promise.all(
    paths.map(async (path) => {
      const url = resolveRegistryUrl(path)
      const requestUrl = options.source?.requestUrl ?? url
      const headers =
        options.source?.headers ?? getRegistryHeadersFromContext(url)
      const cacheKey = getRegistryCacheKey(requestUrl, headers)

      if (options.useCache && registryCache.has(cacheKey)) {
        return registryCache.get(cacheKey)
      }

      const fetchPromise = (async () => {
        const requestHeaders = new Headers({
          Accept: "application/vnd.shadcn.v1+json, application/json;q=0.9",
          "User-Agent": "shadcn",
        })

        for (const [key, value] of Object.entries(headers)) {
          requestHeaders.set(key, value)
        }

        const response = await fetchWithProxy(requestUrl, {
          headers: requestHeaders,
        }).catch((error) => {
          throw hideRequestUrl(error, requestUrl, url)
        })

        if (!response.ok) {
          let messageFromServer = undefined

          if (
            response.headers.get("content-type")?.includes("application/json")
          ) {
            const json = await parseJson(response, requestUrl, url)
            const parsed = z
              .object({
                // RFC 7807.
                detail: z.string().optional(),
                title: z.string().optional(),
                // Standard error response.
                message: z.string().optional(),
                error: z.string().optional(),
              })
              .safeParse(json)

            if (parsed.success) {
              // Prefer RFC 7807 detail field, then message field.
              messageFromServer = parsed.data.detail || parsed.data.message

              if (parsed.data.error) {
                messageFromServer = `[${parsed.data.error}] ${messageFromServer}`
              }

              if (messageFromServer) {
                messageFromServer = hideAddedParams(
                  messageFromServer,
                  requestUrl,
                  url
                )
              }
            }
          }

          if (response.status === 401) {
            throw new RegistryUnauthorizedError(url, messageFromServer)
          }

          if (response.status === 404) {
            throw new RegistryNotFoundError(url, messageFromServer)
          }

          if (response.status === 410) {
            throw new RegistryGoneError(url, messageFromServer)
          }

          if (response.status === 403) {
            throw new RegistryForbiddenError(url, messageFromServer)
          }

          throw new RegistryFetchError(url, response.status, messageFromServer)
        }

        return parseJson(response, requestUrl, url)
      })()

      if (options.useCache) {
        registryCache.set(cacheKey, fetchPromise)
      }
      return fetchPromise
    })
  )

  return results
}

// A JSON syntax error quotes the response, which may repeat the added params.
async function parseJson(response: Response, requestUrl: string, url: string) {
  try {
    return await response.json()
  } catch (error) {
    throw requestUrl === url ? error : new Error(`Invalid JSON from ${url}`)
  }
}

// Shows the original URL in error text, without the params added to the request.
function hideAddedParams(text: string, requestUrl: string, url: string) {
  const { searchParams } = new URL(url)
  const addedParams = Array.from(new URL(requestUrl).searchParams).filter(
    ([key]) => !searchParams.has(key)
  )

  return addedParams.reduce(
    (safeText, [key, value]) =>
      [
        new URLSearchParams([[key, value]]).toString(),
        `${key}=${value}`,
      ].reduce(
        (result, param) => result.split(param).join(`${key}=***`),
        safeText
      ),
    text.split(requestUrl).join(url)
  )
}

function hideRequestUrl(error: unknown, requestUrl: string, url: string) {
  if (requestUrl === url || !(error instanceof Error)) {
    return error
  }

  const safeError = new Error(
    hideAddedParams(error.message, requestUrl, url)
  ) as Error & { cause?: unknown }
  safeError.cause = (error as Error & { cause?: unknown }).cause
  return safeError
}

function getRegistryCacheKey(
  url: string,
  headers: Record<string, string>
): string {
  const normalizedHeaders = Object.entries(headers)
    .map(([key, value]) => [key.toLowerCase(), value] as const)
    .sort(([a], [b]) => a.localeCompare(b))
  const headersHash = createHash("sha256")
    .update(JSON.stringify(normalizedHeaders))
    .digest("hex")

  return `${url}:${headersHash}`
}

export async function fetchRegistryLocal(filePath: string) {
  try {
    let expandedPath = filePath
    if (filePath.startsWith("~/")) {
      expandedPath = path.join(homedir(), filePath.slice(2))
    }

    const resolvedPath = path.resolve(expandedPath)
    const content = await fs.readFile(resolvedPath, "utf8")
    const parsed = JSON.parse(content)

    try {
      return registryItemSchema.parse(parsed)
    } catch (error) {
      throw new RegistryParseError(filePath, error)
    }
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes("ENOENT") ||
        error.message.includes("no such file"))
    ) {
      throw new RegistryLocalFileError(filePath, error)
    }
    if (error instanceof RegistryParseError) {
      throw error
    }
    // For other errors (like JSON parse errors), throw as local file error
    throw new RegistryLocalFileError(filePath, error)
  }
}
