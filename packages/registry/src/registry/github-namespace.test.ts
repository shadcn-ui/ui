import { execa } from "execa"
import { http, HttpResponse } from "msw"
import { setupServer } from "msw/node"
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import { getRegistry, getRegistryItems, resolveRegistryItems } from "./api"
import { RegistryValidationError } from "./errors"
import { resetGitHubAuthNotices } from "./github-auth"
import { resolveRegistryNamespaces } from "./namespaces"
import { registryConfigSchema } from "./schema"
import { searchRegistries } from "./search"
import { validateRegistryConfigForItems } from "./validator"

vi.mock("execa", () => ({ execa: vi.fn() }))

const HEAD_SHA = "1".repeat(40)
const V1_SHA = "2".repeat(40)
const V2_SHA = "3".repeat(40)

type Item = { name: string; registryDependencies?: string[] }

let requests: { url: string; authorization: string | null }[] = []
let repositories: Record<string, Item[]> = {}
let privateRepositories: string[] = []

function getFile(repository: string, filePath: string) {
  const items = repositories[repository]
  if (!items) {
    return null
  }

  if (filePath === "registry.json") {
    return JSON.stringify({
      name: "acme-ui",
      homepage: "https://github.com/acme/ui",
      items: items.map((item) => ({
        ...item,
        type: "registry:ui",
        files: [{ path: `${item.name}.tsx`, type: "registry:ui" }],
      })),
    })
  }

  return `// ${repository} ${filePath}`
}

const server = setupServer(
  http.get(
    "https://raw.githubusercontent.com/:owner/:repo/:sha/:file",
    ({ request, params }) => {
      const repository = `${params.owner}/${params.repo}`
      requests = [
        ...requests,
        {
          url: request.url,
          authorization: request.headers.get("authorization"),
        },
      ]
      const file = privateRepositories.includes(repository)
        ? null
        : getFile(repository, String(params.file))
      return file === null
        ? new HttpResponse(null, { status: 404 })
        : HttpResponse.text(file)
    }
  ),
  http.get(
    "https://api.github.com/repos/:owner/:repo/contents/:file",
    ({ request, params }) => {
      requests = [
        ...requests,
        {
          url: request.url,
          authorization: request.headers.get("authorization"),
        },
      ]
      const file = getFile(
        `${params.owner}/${params.repo}`,
        String(params.file)
      )
      return file === null
        ? new HttpResponse(null, { status: 404 })
        : HttpResponse.text(file)
    }
  )
)

function withNamespaces(registries: Record<string, string>) {
  return { config: { registries } }
}

function fetchedShas() {
  return new Set(requests.map(({ url }) => new URL(url).pathname.split("/")[3]))
}

beforeAll(() => server.listen({ onUnhandledRequest: "error" }))
afterAll(() => server.close())

beforeEach(() => {
  requests = []
  privateRepositories = []
  repositories = { "acme/ui": [{ name: "button" }] }
  vi.stubEnv("GH_TOKEN", "")
  vi.stubEnv("GITHUB_TOKEN", "")
  resetGitHubAuthNotices()
  vi.mocked(execa).mockImplementation(((command: string) =>
    command === "gh"
      ? Promise.reject(
          Object.assign(new Error("spawn gh ENOENT"), { code: "ENOENT" })
        )
      : Promise.resolve({
          stdout: [
            `ref: refs/heads/main\tHEAD`,
            `${HEAD_SHA}\tHEAD`,
            `${HEAD_SHA}\trefs/heads/main`,
            `${V1_SHA}\trefs/tags/v1.0.0`,
            `${V2_SHA}\trefs/tags/v2.0.0`,
          ].join("\n"),
        })) as unknown as typeof execa)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.mocked(execa).mockReset()
})

describe("registries config", () => {
  it.each(["acme/ui", "acme/ui#v1.0.0", "acme/ui#feature/forms"])(
    "should accept the GitHub repository %s",
    (source) => {
      expect(registryConfigSchema.safeParse({ "@acme": source }).success).toBe(
        true
      )
    }
  )

  it.each([
    "acme",
    "acme/ui/button",
    "acme/ui#",
    "acme/ui#-bad",
    "-acme/ui",
    "https://acme.com/r",
    "../ui",
  ])("should reject %s", (source) => {
    const result = registryConfigSchema.safeParse({ "@acme": source })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toContain("owner/repo#ref")
  })
})

describe("namespace pointing at a GitHub registry", () => {
  it("should fetch an item from the repository", async () => {
    const [item] = await getRegistryItems(
      ["@acme/button"],
      withNamespaces({ "@acme": "acme/ui" })
    )

    expect(item).toMatchObject({
      name: "button",
      files: [{ content: "// acme/ui button.tsx" }],
    })
    expect(fetchedShas()).toEqual(new Set([HEAD_SHA]))
  })

  it.each([
    ["the ref of the namespace", "acme/ui#v1.0.0", "@acme/button", V1_SHA],
    ["the ref of the item", "acme/ui", "@acme/button#v2.0.0", V2_SHA],
    [
      "the ref of the item over the namespace",
      "acme/ui#v1.0.0",
      "@acme/button#v2.0.0",
      V2_SHA,
    ],
  ])("should use %s", async (_label, source, address, sha) => {
    await getRegistryItems([address], withNamespaces({ "@acme": source }))

    expect(fetchedShas()).toEqual(new Set([sha]))
  })

  it("should reject an empty item ref", async () => {
    await expect(
      getRegistryItems(
        ["@acme/button#"],
        withNamespaces({ "@acme": "acme/ui#v1.0.0" })
      )
    ).rejects.toThrow(RegistryValidationError)
  })

  it("should reject a ref without an item name before any request", async () => {
    await expect(
      getRegistryItems(
        ["@acme/#v1.0.0"],
        withNamespaces({ "@acme": "acme/ui" })
      )
    ).rejects.toThrow('Missing item name in "@acme/#v1.0.0"')
    expect(requests).toEqual([])
  })

  it("should read a private repository with the GitHub token", async () => {
    vi.stubEnv("GH_TOKEN", "secret")
    privateRepositories = ["acme/ui"]

    const [item] = await getRegistryItems(
      ["@acme/button"],
      withNamespaces({ "@acme": "acme/ui" })
    )

    expect(item.name).toBe("button")
    expect(
      requests
        .filter(({ authorization }) => authorization)
        .map(({ url }) => new URL(url).hostname)
    ).toEqual(["api.github.com", "api.github.com"])
  })

  it("should install namespaced dependencies before their dependents", async () => {
    repositories = {
      "acme/ui": [
        { name: "form", registryDependencies: ["@acme/field", "@other/field"] },
        { name: "field", registryDependencies: ["@acme/label#v2.0.0"] },
        { name: "label" },
      ],
      "other/kit": [{ name: "field" }],
    }

    const tree = await resolveRegistryItems(
      ["@acme/form"],
      withNamespaces({ "@acme": "acme/ui", "@other": "other/kit" })
    )

    const contents = tree?.files?.map(({ content }) => content) ?? []
    expect(contents).toHaveLength(4)
    expect(contents.indexOf("// acme/ui label.tsx")).toBeLessThan(
      contents.indexOf("// acme/ui field.tsx")
    )
    expect(contents.at(-1)).toBe("// acme/ui form.tsx")
  })

  it("should order same-name items from different repositories", async () => {
    repositories = {
      "acme/ui": [
        { name: "field" },
        { name: "form", registryDependencies: ["@other/field"] },
      ],
      "other/kit": [{ name: "field" }],
    }

    const tree = await resolveRegistryItems(
      ["@acme/field", "@acme/form"],
      withNamespaces({ "@acme": "acme/ui", "@other": "other/kit" })
    )

    const contents = tree?.files?.map(({ content }) => content) ?? []
    expect(contents.indexOf("// other/kit field.tsx")).toBeLessThan(
      contents.indexOf("// acme/ui form.tsx")
    )
  })

  it("should install an item once when it is named both ways", async () => {
    repositories = {
      "acme/ui": [
        { name: "card", registryDependencies: ["acme/ui/button"] },
        { name: "button" },
      ],
    }

    const tree = await resolveRegistryItems(
      ["@acme/button", "@acme/card"],
      withNamespaces({ "@acme": "acme/ui" })
    )

    expect(tree?.files?.map(({ content }) => content)).toEqual([
      "// acme/ui button.tsx",
      "// acme/ui card.tsx",
    ])
  })

  it.each(["@acme", "@acme/registry"])(
    "should list the catalog of %s",
    async (name) => {
      const registry = await getRegistry(
        name,
        withNamespaces({ "@acme": "acme/ui#v1.0.0" })
      )

      expect(registry.items.map((item) => item.name)).toEqual(["button"])
      expect(fetchedShas()).toEqual(new Set([V1_SHA]))
    }
  )

  it("should suggest the namespaced address in search results", async () => {
    const results = await searchRegistries(
      ["@acme"],
      withNamespaces({ "@acme": "acme/ui" })
    )

    expect(results.items[0].addCommandArgument).toBe("@acme/button")
  })

  it("should pass validation and discover nested namespaces", async () => {
    repositories = {
      "acme/ui": [{ name: "button", registryDependencies: ["@other/x"] }],
    }
    const config = {
      registries: { "@acme": "acme/ui" },
    } as unknown as Parameters<typeof resolveRegistryNamespaces>[1]

    expect(() =>
      validateRegistryConfigForItems(["@acme/button"], config)
    ).not.toThrow()
    expect(await resolveRegistryNamespaces(["@acme/button"], config)).toEqual([
      "@acme",
      "@other",
    ])
  })
})
