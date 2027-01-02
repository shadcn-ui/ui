import { RegistryValidationError } from "@/src/registry/errors"

const GITHUB_OWNER_PATTERN =
  /^(?!.*--)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/
const GITHUB_REPO_PATTERN = /^[a-zA-Z0-9._-]+$/
const INVALID_GITHUB_REPO_NAMES = new Set([".", ".."])
const CONTROL_CHARACTER_PATTERN = /[\x00-\x1F\x7F]/
const WHITESPACE_PATTERN = /\s/
const GITHUB_REF_OPTION_PATTERN = /^-/

export type ResolvedGitHubRegistrySource = {
  owner: string
  repo: string
  ref?: string
}

export function resolveGitHubRegistrySource(source: string) {
  const hashIndex = source.indexOf("#")
  const path = hashIndex === -1 ? source : source.slice(0, hashIndex)
  const ref = hashIndex === -1 ? undefined : source.slice(hashIndex + 1)
  const parts = path.split("/")

  if (parts.length !== 2) {
    return null
  }

  const [owner, repo] = parts
  if (!isGitHubOwner(owner) || !isGitHubRepo(repo)) {
    return null
  }

  if (ref !== undefined && !isValidGitHubRef(ref)) {
    throw new RegistryValidationError(
      `Invalid GitHub ref in registry source "${source}".`,
      {
        context: {
          source,
          ref,
        },
        suggestion:
          "Use a non-empty branch, tag, or commit SHA without whitespace, control characters or leading dashes.",
      }
    )
  }

  return {
    owner,
    repo,
    ref,
  } satisfies ResolvedGitHubRegistrySource
}

export function isGitHubRegistrySource(source: string) {
  return resolveGitHubRegistrySource(source) !== null
}

export function isGitHubOwner(owner: string) {
  return GITHUB_OWNER_PATTERN.test(owner)
}

export function isGitHubRepo(repo: string) {
  return GITHUB_REPO_PATTERN.test(repo) && !INVALID_GITHUB_REPO_NAMES.has(repo)
}

export function isValidGitHubRef(ref: string) {
  return (
    !!ref &&
    !CONTROL_CHARACTER_PATTERN.test(ref) &&
    !WHITESPACE_PATTERN.test(ref) &&
    !GITHUB_REF_OPTION_PATTERN.test(ref)
  )
}
