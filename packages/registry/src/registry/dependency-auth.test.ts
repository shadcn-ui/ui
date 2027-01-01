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

import { resolveRegistryItems } from "./api"
import { clearRegistryCache } from "./fetcher"
import { resolveRegistryNamespaces } from "./namespaces"

const ACME = "https://acme.test/r"

type RecordedRequest = { url: string; authorization: string | null }

let requests: RecordedRequest[] = []
let items: Record<string, { name?: string; dependencies?: string[] }> = {}

const server = setupServer(
  http.get("*", ({ request }) => {
    const url = new URL(request.url)
    requests = [
      ...requests,
      { url: request.url, authorization: request.headers.get("authorization") },
    ]

    const item = items[`${url.origin}${url.pathname}`]
    if (!item) {
      return HttpResponse.json({ error: "Not Found" }, { status: 404 })
    }

    const name = item.name ?? url.pathname.split("/").pop()!.split(".")[0]
    return HttpResponse.json({
      name,
      type: "registry:ui",
      registryDependencies: item.dependencies,
      files: [
        { path: `${name}.tsx`, type: "registry:ui", content: `// ${name}` },
      ],
    })
  })
)

function findRequest(pathname: string) {
  return requests.find(({ url }) => new URL(url).pathname === pathname)
}

beforeAll(() => server.listen({ onUnhandledRequest: "error" }))
afterAll(() => server.close())
beforeEach(() => {
  requests = []
  items = {}
  clearRegistryCache()
})
afterEach(() => vi.unstubAllEnvs())

describe("credentials for URLs of a configured registry", () => {
  const withHeaders = {
    registries: {
      "@acme": {
        url: `${ACME}/{name}.json`,
        headers: { Authorization: "Bearer ${ACME_TOKEN}" },
      },
    },
  }

  beforeEach(() => {
    vi.stubEnv("ACME_TOKEN", "secret")
  })

  it("should send the registry headers to URL dependencies", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: [`${ACME}/child.json`] },
      [`${ACME}/child.json`]: { dependencies: [`${ACME}/grandchild.json`] },
      [`${ACME}/grandchild.json`]: {},
    }

    const tree = await resolveRegistryItems(["@acme/parent"], {
      config: withHeaders,
    })

    expect(tree?.files).toHaveLength(3)
    expect(requests.map(({ authorization }) => authorization)).toEqual([
      "Bearer secret",
      "Bearer secret",
      "Bearer secret",
    ])
  })

  it.each([
    [
      "params",
      { url: `${ACME}/{name}.json`, params: { token: "${ACME_TOKEN}" } },
    ],
    ["a query in the URL", `${ACME}/{name}.json?token=\${ACME_TOKEN}`],
  ])(
    "should add the registry query to URL dependencies when set through %s",
    async (_label, registry) => {
      items = {
        [`${ACME}/parent.json`]: { dependencies: [`${ACME}/child.json?v=2`] },
        [`${ACME}/child.json`]: {},
      }

      await resolveRegistryItems(["@acme/parent"], {
        config: { registries: { "@acme": registry } },
      })

      expect(findRequest("/r/child.json")?.url).toBe(
        `${ACME}/child.json?v=2&token=secret`
      )
    }
  )

  it("should keep a query parameter the dependency already sets", async () => {
    items = {
      [`${ACME}/parent.json`]: {
        dependencies: [`${ACME}/child.json?token=own`],
      },
      [`${ACME}/child.json`]: {},
    }

    await resolveRegistryItems(["@acme/parent"], {
      config: {
        registries: {
          "@acme": { url: `${ACME}/{name}.json`, params: { token: "secret" } },
        },
      },
    })

    expect(findRequest("/r/child.json")?.url).toBe(
      `${ACME}/child.json?token=own`
    )
  })

  it.each([
    ["another host", "https://evil.test/r/child.json"],
    ["a subdomain", "https://cdn.acme.test/r/child.json"],
    ["another port", "https://acme.test:8443/r/child.json"],
    ["plain http", "http://acme.test/r/child.json"],
    ["another folder", "https://acme.test/other/child.json"],
    ["a path escaping the folder", `${ACME}/../other/child.json`],
    ["an encoded path escape", `${ACME}/..%2Fother/child.json`],
    ["an encoded backslash escape", `${ACME}/..%5cother/child.json`],
    ["a double encoded escape", `${ACME}/%252e%252e%252fother/child.json`],
    ["a path parameter escape", `${ACME}/..;/other/child.json`],
    ["an encoded path parameter escape", `${ACME}/%2e%2E;/other/child.json`],
    ["double encoded dots", `${ACME}/%252e%252e/other/child.json`],
    ["partly double encoded dots", `${ACME}/.%252e/other/child.json`],
    ["another extension", `${ACME}/child.txt`],
  ])("should not send the headers to %s", async (_label, dependency) => {
    const { origin, pathname } = new URL(dependency)
    items = {
      [`${ACME}/parent.json`]: { dependencies: [dependency] },
      [`${origin}${pathname}`]: {},
    }

    await resolveRegistryItems(["@acme/parent"], { config: withHeaders })

    expect(requests).toHaveLength(2)
    expect(requests[1].authorization).toBeNull()
  })

  it("should not match any host when the placeholder is in the host", async () => {
    items = {
      "https://public.test/parent.json": {
        dependencies: ["https://evil.test/x.acme.test/r.json"],
      },
      "https://evil.test/x.acme.test/r.json": {},
    }

    await resolveRegistryItems(["https://public.test/parent.json"], {
      config: {
        registries: {
          "@acme": {
            url: "https://{name}.acme.test/r.json",
            headers: { Authorization: "Bearer secret" },
          },
        },
      },
    })

    expect(requests.map(({ authorization }) => authorization)).toEqual([
      null,
      null,
    ])
  })

  it("should keep the headers of the namespace an item was resolved from", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: ["@second/child"] },
      [`${ACME}/child.json`]: {},
    }
    const registry = (token: string) => ({
      url: `${ACME}/{name}.json`,
      headers: { Authorization: `Bearer ${token}` },
    })

    await resolveRegistryItems(["@first/parent"], {
      config: {
        registries: { "@first": registry("one"), "@second": registry("two") },
      },
    })

    expect(findRequest("/r/child.json")?.authorization).toBe("Bearer two")
  })

  it("should not send the headers when a name leaves the registry folder", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: ["@acme/../other/child"] },
      "https://acme.test/other/child.json": {},
    }

    await resolveRegistryItems(["@acme/parent"], { config: withHeaders })

    expect(findRequest("/other/child.json")?.authorization).toBeNull()
  })

  it("should prefer the deeper registry folder over a longer URL ending", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: [`${ACME}/team/child.json`] },
      [`${ACME}/team/child.json`]: {},
    }

    await resolveRegistryItems(["@root/parent"], {
      config: {
        registries: {
          "@root": {
            url: `${ACME}/{name}.json`,
            headers: { Authorization: "root" },
          },
          "@team": {
            url: `${ACME}/team/{name}`,
            headers: { Authorization: "team" },
          },
        },
      },
    })

    expect(findRequest("/r/team/child.json")?.authorization).toBe("team")
  })

  it("should prefer the longer URL ending inside the same folder", async () => {
    items = { [`${ACME}/child.json`]: {} }

    await resolveRegistryItems([`${ACME}/child.json`], {
      config: {
        registries: {
          "@any": { url: `${ACME}/{name}`, headers: { Authorization: "any" } },
          "@json": {
            url: `${ACME}/{name}.json`,
            headers: { Authorization: "json" },
          },
        },
      },
    })

    expect(requests[0].authorization).toBe("json")
  })

  it("should not match a URL that repeats a registry param with another value", async () => {
    items = { [`${ACME}/child.json`]: {} }

    await resolveRegistryItems([`${ACME}/child.json?team=a&team=b`], {
      config: {
        registries: {
          "@acme": {
            url: `${ACME}/{name}.json`,
            params: { team: "a" },
            headers: { Authorization: "a" },
          },
        },
      },
    })

    expect(requests[0].authorization).toBeNull()
  })

  it("should not use a registry whose variable is missing", async () => {
    vi.stubEnv("ACME_TEAM", "")
    items = { [`${ACME}/child.json`]: {} }

    await resolveRegistryItems([`${ACME}/child.json?team=other`], {
      config: {
        registries: {
          "@acme": {
            url: `${ACME}/{name}.json`,
            params: { team: "${ACME_TEAM}" },
            headers: { Authorization: "a" },
          },
        },
      },
    })

    expect(requests[0].authorization).toBeNull()
  })

  it("should support an encoded slash in the registry URL", async () => {
    const folder = "https://git.test/projects/acme%2Fui/files"
    items = {
      [`${folder}/parent.json/raw`]: {
        name: "parent",
        dependencies: [
          `${folder}/child.json/raw`,
          `${folder}/..%2Fsecret.json/raw`,
        ],
      },
      [`${folder}/child.json/raw`]: { name: "child" },
      [`${folder}/..%2Fsecret.json/raw`]: { name: "secret" },
    }

    await resolveRegistryItems(["@git/parent"], {
      config: {
        registries: {
          "@git": {
            url: `${folder}/{name}.json/raw`,
            headers: { Authorization: "git" },
          },
        },
      },
    })

    expect(requests.map(({ authorization }) => authorization)).toEqual([
      "git",
      "git",
      null,
    ])
  })

  it("should not fetch an item again when it was already resolved by name", async () => {
    const url = "https://api.test/item"
    server.use(
      http.get(url, ({ request }) => {
        const name = new URL(request.url).searchParams.get("name")
        return request.headers.get("authorization")
          ? HttpResponse.json({
              name,
              type: "registry:ui",
              registryDependencies: {
                parent: ["@api/shared", "@api/other"],
                other: [`${url}?name=shared`],
              }[name!],
            })
          : HttpResponse.json({}, { status: 401 })
      })
    )

    const tree = resolveRegistryItems(["@api/parent"], {
      config: {
        registries: {
          "@api": {
            url: `${url}?name={name}`,
            headers: { Authorization: "api" },
          },
        },
      },
    })
    await expect(tree).resolves.toBeTruthy()
    server.resetHandlers()
  })

  it("should not mix the query of a registry sharing the same URL", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: ["@second/child"] },
      [`${ACME}/child.json`]: {},
    }

    await resolveRegistryItems(["@first/parent"], {
      config: {
        registries: {
          "@first": { url: `${ACME}/{name}.json`, params: { token: "one" } },
          "@second": {
            url: `${ACME}/{name}.json`,
            headers: { Authorization: "Bearer two" },
          },
        },
      },
    })

    expect(findRequest("/r/child.json")).toEqual({
      url: `${ACME}/child.json`,
      authorization: "Bearer two",
    })
  })

  it("should not add the headers of a registry sharing the same URL", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: ["@second/child"] },
      [`${ACME}/child.json`]: {},
    }

    await resolveRegistryItems(["@first/parent"], {
      config: {
        registries: {
          "@first": {
            url: `${ACME}/{name}.json`,
            headers: { Authorization: "Bearer one" },
          },
          "@second": { url: `${ACME}/{name}.json`, params: { token: "two" } },
        },
      },
    })

    expect(findRequest("/r/child.json")).toEqual({
      url: `${ACME}/child.json?token=two`,
      authorization: null,
    })
  })

  it("should not add the headers of a more specific registry to a namespace item", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: ["@root/team/child"] },
      [`${ACME}/team/child.json`]: {},
    }

    await resolveRegistryItems(["@root/parent"], {
      config: {
        registries: {
          "@root": `${ACME}/{name}.json`,
          "@team": {
            url: `${ACME}/team/{name}.json`,
            headers: { Authorization: "Bearer team" },
          },
        },
      },
    })

    expect(findRequest("/r/team/child.json")?.authorization).toBeNull()
  })

  it("should use the most specific registry for a URL dependency", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: [`${ACME}/team/child.json`] },
      [`${ACME}/team/child.json`]: {},
    }

    await resolveRegistryItems(["@root/parent"], {
      config: {
        registries: {
          "@root": {
            url: `${ACME}/{name}.json`,
            headers: { Authorization: "Bearer root" },
          },
          "@team": {
            url: `${ACME}/team/{name}.json`,
            headers: { Authorization: "Bearer team" },
          },
        },
      },
    })

    expect(findRequest("/r/team/child.json")?.authorization).toBe("Bearer team")
  })

  it.each(["@root/parent", `${ACME}/parent.json`])(
    "should not pass the token of a configured registry down from %s",
    async (parent) => {
      items = {
        [`${ACME}/parent.json`]: {
          dependencies: [`${ACME}/team/child.json`, `${ACME}/open/child.json`],
        },
        [`${ACME}/team/child.json`]: {},
        [`${ACME}/open/child.json`]: {},
      }

      await resolveRegistryItems([parent], {
        config: {
          registries: {
            "@root": { url: `${ACME}/{name}.json`, params: { token: "root" } },
            "@team": {
              url: `${ACME}/team/{name}.json`,
              params: { token: "team" },
            },
            "@open": `${ACME}/open/{name}.json`,
          },
        },
      })

      expect(requests.map(({ url }) => url)).toEqual([
        `${ACME}/parent.json?token=root`,
        `${ACME}/team/child.json?token=team`,
        `${ACME}/open/child.json`,
      ])
    }
  )

  it.each([
    [{ params: { token: "team" } }, "?token=team", null],
    [{ headers: { Authorization: "Bearer team" } }, "", "Bearer team"],
  ])(
    "should prefer registry credentials %j over a pasted token",
    async (credentials, query, authorization) => {
      items = {
        [`${ACME}/parent.json`]: { dependencies: [`${ACME}/team/child.json`] },
        [`${ACME}/team/child.json`]: {},
      }

      await resolveRegistryItems([`${ACME}/parent.json?token=pasted`], {
        config: {
          registries: {
            "@team": { url: `${ACME}/team/{name}.json`, ...credentials },
          },
        },
      })

      expect(findRequest("/r/team/child.json")).toEqual({
        url: `${ACME}/team/child.json${query}`,
        authorization,
      })
    }
  )

  it("should not pass the token of a nested namespace item down", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: ["@root/middle"] },
      [`${ACME}/middle.json`]: { dependencies: [`${ACME}/open/child.json`] },
      [`${ACME}/open/child.json`]: {},
    }

    await resolveRegistryItems(["@root/parent"], {
      config: {
        registries: {
          "@root": { url: `${ACME}/{name}.json`, params: { token: "root" } },
          "@open": `${ACME}/open/{name}.json`,
        },
      },
    })

    expect(findRequest("/r/open/child.json")?.url).toBe(
      `${ACME}/open/child.json`
    )
  })

  it("should tell registries apart by the query of their URL", async () => {
    items = { [`${ACME}/child.json`]: {} }
    const registry = (org: string) => ({
      url: `${ACME}/{name}.json?org=${org}`,
      headers: { Authorization: `Bearer ${org}` },
    })

    await resolveRegistryItems([`${ACME}/child.json?org=b`], {
      config: { registries: { "@a": registry("a"), "@b": registry("b") } },
    })

    expect(requests[0].authorization).toBe("Bearer b")
  })

  describe("when registries differ only by credentials", () => {
    const url = `${ACME}/{name}.json`
    const withHeaders = {
      "@a": { url, headers: { Authorization: "a" } },
      "@b": { url, headers: { Authorization: "b" } },
    }
    const withParams = {
      "@a": { url, params: { org: "a" } },
      "@b": { url, params: { org: "b" } },
    }

    const authorizationsFor = (name: string) =>
      requests
        .filter(({ url }) => url === `${ACME}/${name}.json`)
        .map(({ authorization }) => authorization)

    it.each([
      ["headers", withHeaders, "", "b"],
      ["params", withParams, "?org=b", null],
    ])(
      "should use the registry of the parent for %s, at any depth",
      async (_label, registries, query, authorization) => {
        items = {
          [`${ACME}/parent.json`]: { dependencies: [`${ACME}/child.json`] },
          [`${ACME}/child.json`]: { dependencies: [`${ACME}/grandchild.json`] },
          [`${ACME}/grandchild.json`]: {},
        }

        await resolveRegistryItems(["@b/parent"], { config: { registries } })

        expect(requests).toEqual(
          ["parent", "child", "grandchild"].map((name) => ({
            url: `${ACME}/${name}.json${query}`,
            authorization,
          }))
        )
      }
    )

    it("should use the registry of a parent that is itself a dependency", async () => {
      items = {
        "https://public.test/start.json": { dependencies: ["@b/parent"] },
        [`${ACME}/parent.json`]: { dependencies: [`${ACME}/child.json`] },
        [`${ACME}/child.json`]: {},
      }

      await resolveRegistryItems(["https://public.test/start.json"], {
        config: { registries: withHeaders },
      })

      expect(findRequest("/r/child.json")?.authorization).toBe("b")
    })

    it("should keep parents apart when both registries have the same item", async () => {
      server.use(
        http.get(`${ACME}/button.json`, ({ request }) => {
          const org = request.headers.get("authorization")
          return HttpResponse.json({
            name: `button-${org}`,
            type: "registry:ui",
            registryDependencies: [`${ACME}/only-${org}.json`],
          })
        })
      )
      items = {
        [`${ACME}/only-a.json`]: {},
        [`${ACME}/only-b.json`]: {},
      }

      const urlWithOrg = (org: string) => ({
        url: `${url}?org=${org}`,
        headers: { Authorization: org },
      })
      await resolveRegistryItems(["@a/button", "@b/button"], {
        config: {
          registries: { "@a": urlWithOrg("a"), "@b": urlWithOrg("b") },
        },
      })
      server.resetHandlers()

      expect(findRequest("/r/only-a.json")?.authorization).toBe("a")
      expect(findRequest("/r/only-b.json")?.authorization).toBe("b")
    })

    it("should discover namespaces behind each registry's item at one URL", async () => {
      server.use(
        http.get(`${ACME}/shared.json`, ({ request }) =>
          HttpResponse.json({
            name: "shared",
            type: "registry:ui",
            registryDependencies: [
              `@only-${request.headers.get("authorization")}/button`,
            ],
          })
        )
      )
      items = {
        [`${ACME}/one.json`]: { dependencies: [`${ACME}/shared.json`] },
        [`${ACME}/two.json`]: { dependencies: [`${ACME}/shared.json`] },
      }

      const namespaces = await resolveRegistryNamespaces(["@a/one", "@b/two"], {
        registries: withHeaders,
      } as unknown as Parameters<typeof resolveRegistryNamespaces>[1])
      server.resetHandlers()

      expect(namespaces).toEqual(["@a", "@b", "@only-a", "@only-b"])
    })

    it("should use each parent when both registries have the same item", async () => {
      items = {
        [`${ACME}/button.json`]: { dependencies: [`${ACME}/child.json`] },
        [`${ACME}/child.json`]: {},
      }

      await resolveRegistryItems(["@a/button", "@b/button"], {
        config: { registries: withHeaders },
      })

      expect(authorizationsFor("child")).toEqual(["a", "b"])
    })

    it("should use the credentials when tied registries have the same ones", async () => {
      items = { [`${ACME}/child.json`]: {} }

      await resolveRegistryItems([`${ACME}/child.json`], {
        config: {
          registries: {
            "@acme": withHeaders["@a"],
            "@acme-alias": withHeaders["@a"],
          },
        },
      })

      expect(requests[0].authorization).toBe("a")
    })

    it("should send no credentials when the parent is from no registry", async () => {
      items = {
        "https://public.test/start.json": {
          dependencies: [`${ACME}/child.json`],
        },
        [`${ACME}/child.json`]: {},
      }

      await resolveRegistryItems(["https://public.test/start.json"], {
        config: { registries: withHeaders },
      })

      expect(findRequest("/r/child.json")?.authorization).toBeNull()
    })

    it.each([
      ["direct", `${ACME}/shared.json`, `${ACME}/shared.json`],
      ["mixed with a namespace", "@a/shared", `${ACME}/shared.json`],
    ])(
      "should give each parent its own item when both need one URL, %s",
      async (_label, first, second) => {
        items = {
          [`${ACME}/one.json`]: { dependencies: [first] },
          [`${ACME}/two.json`]: { dependencies: [`${ACME}/middle.json`] },
          [`${ACME}/middle.json`]: { dependencies: [second] },
          [`${ACME}/shared.json`]: {},
        }

        await resolveRegistryItems(["@a/one", "@b/two"], {
          config: { registries: withHeaders },
        })
        expect(authorizationsFor("shared")).toEqual(["a", "b"])

        requests = []
        await resolveRegistryItems(["@b/two", "@a/one"], {
          config: { registries: withHeaders },
        })
        expect(authorizationsFor("shared")).toEqual(["b", "a"])
      }
    )

    it.each([
      ["headers", withHeaders, ["a", "b"]],
      ["params", withParams, ["?org=a", "?org=b"]],
    ])(
      "should give each parent its own item inside one tree, %s",
      async (_label, registries, expected) => {
        items = {
          [`${ACME}/one.json`]: {
            dependencies: [`${ACME}/shared.json`, "@b/two"],
          },
          [`${ACME}/two.json`]: { dependencies: [`${ACME}/shared.json`] },
          [`${ACME}/shared.json`]: {},
        }

        await resolveRegistryItems(["@a/one"], { config: { registries } })

        const shared = requests.filter(({ url }) => url.includes("/shared."))
        expect(
          shared.map(
            ({ url, authorization }) => authorization ?? new URL(url).search
          )
        ).toEqual(expected)
      }
    )

    it("should not fetch a dependency again when it was also requested", async () => {
      items = {
        [`${ACME}/one.json`]: { dependencies: [`${ACME}/shared.json`] },
        [`${ACME}/shared.json`]: {},
      }

      await resolveRegistryItems(["@a/one", `${ACME}/shared.json`], {
        config: { registries: withHeaders },
      })

      expect(authorizationsFor("shared")).toEqual([null])
    })
  })

  it("should prefer the registry whose URL query the dependency has", async () => {
    items = { [`${ACME}/child.json`]: {} }

    await resolveRegistryItems([`${ACME}/child.json?scope=b`], {
      config: {
        registries: {
          "@a": {
            url: `${ACME}/{name}.json`,
            headers: { Authorization: "Bearer a" },
          },
          "@b": {
            url: `${ACME}/{name}.json?scope=b`,
            headers: { Authorization: "Bearer b" },
          },
        },
      },
    })

    expect(requests[0].authorization).toBe("Bearer b")
  })

  it("should fetch public URLs when a registry variable is missing", async () => {
    vi.stubEnv("ACME_TOKEN", "")
    items = { [`${ACME}/public.json`]: {} }

    const tree = await resolveRegistryItems([`${ACME}/public.json`], {
      config: withHeaders,
    })

    expect(tree?.files).toHaveLength(1)
    expect(requests[0].authorization).toBeNull()
  })

  it("should not add an empty param when a registry variable is missing", async () => {
    vi.stubEnv("ACME_TOKEN", "")
    items = { [`${ACME}/public.json`]: {} }

    await resolveRegistryItems([`${ACME}/public.json`], {
      config: {
        registries: { "@acme": `${ACME}/{name}.json?token=\${ACME_TOKEN}` },
      },
    })

    expect(requests[0].url).toBe(`${ACME}/public.json`)
  })

  it("should leave URLs alone when the placeholder is in the query", async () => {
    items = { [`${ACME}/item`]: {} }

    await resolveRegistryItems([`${ACME}/item?name=button`], {
      config: {
        registries: {
          "@acme": {
            url: `${ACME}/item?name={name}`,
            headers: { Authorization: "Bearer secret" },
          },
        },
      },
    })

    expect(requests).toEqual([
      { url: `${ACME}/item?name=button`, authorization: null },
    ])
  })

  it("should not match a URL without an item name", async () => {
    items = { [`${ACME}/r.json`]: {} }

    await resolveRegistryItems([`${ACME}/r.json`], {
      config: {
        registries: {
          "@acme": {
            url: `${ACME}/{name}/r.json`,
            headers: { Authorization: "Bearer secret" },
          },
        },
      },
    })

    expect(requests[0].authorization).toBeNull()
  })

  it("should discover namespaces behind a private URL dependency", async () => {
    server.use(
      http.get(`${ACME}/child.json`, ({ request }) =>
        request.headers.get("authorization") === "Bearer secret"
          ? HttpResponse.json({
              name: "child",
              type: "registry:ui",
              registryDependencies: ["@other/button"],
            })
          : HttpResponse.json({}, { status: 401 })
      )
    )
    items = {
      [`${ACME}/parent.json`]: { dependencies: [`${ACME}/child.json`] },
    }

    const namespaces = await resolveRegistryNamespaces(
      ["@acme/parent"],
      withHeaders as unknown as Parameters<typeof resolveRegistryNamespaces>[1]
    )
    server.resetHandlers()

    expect(namespaces).toEqual(["@acme", "@other"])
  })
})

describe("token of a pasted URL", () => {
  it("should keep the tokens of two pasted URLs apart", async () => {
    items = {
      [`${ACME}/one.json`]: { dependencies: [`${ACME}/shared.json`] },
      [`${ACME}/two.json`]: { dependencies: [`${ACME}/shared.json`] },
      [`${ACME}/shared.json`]: {},
    }

    await resolveRegistryItems([
      `${ACME}/one.json?token=1`,
      `${ACME}/two.json?token=2`,
    ])

    expect(requests.slice(2).map(({ url }) => url)).toEqual([
      `${ACME}/shared.json?token=1`,
      `${ACME}/shared.json?token=2`,
    ])
  })

  it("should pass the token down to nested URL dependencies", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: [`${ACME}/ui/child.json`] },
      [`${ACME}/ui/child.json`]: {
        dependencies: [`${ACME}/ui/grandchild.json`],
      },
      [`${ACME}/ui/grandchild.json`]: {},
    }

    const tree = await resolveRegistryItems([`${ACME}/parent.json?token=a%2Bb`])

    expect(tree?.files).toHaveLength(3)
    expect(
      requests.map(({ url }) => new URL(url).searchParams.get("token"))
    ).toEqual(["a+b", "a+b", "a+b"])
  })

  it("should pass the token when the URL also matches a registry", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: [`${ACME}/child.json`] },
      [`${ACME}/child.json`]: {},
    }

    await resolveRegistryItems([`${ACME}/parent.json?token=pasted`], {
      config: { registries: { "@acme": `${ACME}/{name}.json` } },
    })

    expect(findRequest("/r/child.json")?.url).toBe(
      `${ACME}/child.json?token=pasted`
    )
  })

  it.each([
    ["param", { params: { v: "2" } }],
    ["header", { headers: { "X-Client": "cli" } }],
  ])(
    "should pass the token when the registry has its own %s",
    async (_label, settings) => {
      items = {
        [`${ACME}/parent.json`]: { dependencies: [`${ACME}/child.json`] },
        [`${ACME}/child.json`]: {},
      }

      await resolveRegistryItems([`${ACME}/parent.json?token=secret`], {
        config: {
          registries: { "@acme": { url: `${ACME}/{name}.json`, ...settings } },
        },
      })

      const { searchParams } = new URL(findRequest("/r/child.json")!.url)
      expect(searchParams.get("token")).toBe("secret")
    }
  )

  it("should add the token once when the registry has the same one", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: [`${ACME}/child.json`] },
      [`${ACME}/child.json`]: {},
    }

    await resolveRegistryItems([`${ACME}/parent.json?token=secret`], {
      config: {
        registries: {
          "@acme": { url: `${ACME}/{name}.json`, params: { token: "secret" } },
        },
      },
    })

    expect(requests[1].url).toBe(`${ACME}/child.json?token=secret`)
  })

  it("should not pass the token to a registry with a missing variable", async () => {
    vi.stubEnv("TEAM_TOKEN", "")
    items = {
      [`${ACME}/parent.json`]: { dependencies: [`${ACME}/team/child.json`] },
      [`${ACME}/team/child.json`]: {},
    }

    await resolveRegistryItems([`${ACME}/parent.json?token=secret`], {
      config: {
        registries: {
          "@team": {
            url: `${ACME}/team/{name}.json`,
            headers: { Authorization: "${TEAM_TOKEN}" },
          },
        },
      },
    })

    expect(requests[1].url).toBe(`${ACME}/team/child.json`)
  })

  it("should not fetch an item again without the token", async () => {
    items = {
      [`${ACME}/parent.json`]: {
        dependencies: [`${ACME}/child.json`, "https://public.test/other.json"],
      },
      "https://public.test/other.json": {
        dependencies: [`${ACME}/child.json`],
      },
      [`${ACME}/child.json`]: {},
    }

    await resolveRegistryItems([`${ACME}/parent.json?token=secret`])

    expect(
      requests.map(({ url }) => url).filter((url) => url.includes("child"))
    ).toEqual([`${ACME}/child.json?token=secret`])
  })

  it("should pass the token when the folder has an encoded slash", async () => {
    const folder = "https://git.test/acme%2Fui"
    items = {
      [`${folder}/parent.json`]: { dependencies: [`${folder}/child.json`] },
      [`${folder}/child.json`]: {},
    }

    await resolveRegistryItems([`${folder}/parent.json?token=secret`])

    expect(requests[1].url).toBe(`${folder}/child.json?token=secret`)
  })

  it("should pass only the token and keep the dependency query", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: [`${ACME}/child.json?v=2`] },
      [`${ACME}/child.json`]: {},
    }

    await resolveRegistryItems([`${ACME}/parent.json?token=secret&style=new`])

    expect(findRequest("/r/child.json")?.url).toBe(
      `${ACME}/child.json?v=2&token=secret`
    )
  })

  it("should keep a token the dependency already has", async () => {
    items = {
      [`${ACME}/parent.json`]: {
        dependencies: [`${ACME}/child.json?token=own`],
      },
      [`${ACME}/child.json`]: {},
    }

    await resolveRegistryItems([`${ACME}/parent.json?token=secret`])

    expect(findRequest("/r/child.json")?.url).toBe(
      `${ACME}/child.json?token=own`
    )
  })

  it.each([
    ["another host", "https://evil.test/r/child.json"],
    ["a subdomain", "https://cdn.acme.test/r/child.json"],
    ["another port", "https://acme.test:8443/r/child.json"],
    ["plain http", "http://acme.test/r/child.json"],
    ["another folder", "https://acme.test/other/child.json"],
    ["a folder with the same prefix", "https://acme.test/r-public/child.json"],
    ["a path escaping the folder", `${ACME}/../other/child.json`],
    ["an encoded path escape", `${ACME}/..%2Fother/child.json`],
    ["an encoded backslash escape", `${ACME}/..%5cother/child.json`],
    ["a double encoded escape", `${ACME}/%252e%252e%252fother/child.json`],
    ["a path parameter escape", `${ACME}/..;/other/child.json`],
    ["an encoded path parameter escape", `${ACME}/%2e%2E;/other/child.json`],
    ["double encoded dots", `${ACME}/%252e%252e/other/child.json`],
    ["partly double encoded dots", `${ACME}/.%252e/other/child.json`],
  ])("should not pass the token to %s", async (_label, dependency) => {
    const { origin, pathname } = new URL(dependency)
    items = {
      [`${ACME}/parent.json`]: { dependencies: [dependency] },
      [`${origin}${pathname}`]: {},
    }

    await resolveRegistryItems([`${ACME}/parent.json?token=secret`])

    expect(requests).toHaveLength(2)
    expect(requests[1].url).not.toContain("secret")
  })

  it("should not reuse the token in a later command", async () => {
    items = {
      [`${ACME}/parent.json`]: { dependencies: [`${ACME}/child.json`] },
      [`${ACME}/child.json`]: {},
    }

    await resolveRegistryItems([`${ACME}/parent.json?token=secret`])
    await resolveRegistryItems([`${ACME}/child.json`])

    expect(requests.at(-1)?.url).toBe(`${ACME}/child.json`)
  })

  it("should install a shared dependency once and before its dependents", async () => {
    items = {
      [`${ACME}/parent.json`]: {
        dependencies: [`${ACME}/left.json`, `${ACME}/file-name.json`],
      },
      [`${ACME}/left.json`]: { dependencies: [`${ACME}/file-name.json`] },
      [`${ACME}/file-name.json`]: { name: "shared" },
    }

    const tree = await resolveRegistryItems([
      `${ACME}/parent.json?token=secret`,
    ])

    expect(tree?.files?.map(({ path }) => path)).toEqual([
      "shared.tsx",
      "left.tsx",
      "parent.tsx",
    ])
  })
})

describe("error messages for URLs with added credentials", () => {
  const pasted = [`${ACME}/parent.json?token=secret`, undefined] as const
  const configured = [
    "@acme/parent",
    {
      registries: {
        "@acme": { url: `${ACME}/{name}.json`, params: { token: "secret" } },
      },
    },
  ] as const

  let sentTokens: (string | null)[] = []

  async function getDependencyError(
    [parent, config]: typeof pasted | typeof configured,
    respond: (info: { request: Request }) => Response
  ) {
    server.use(
      http.get(`${ACME}/child.json`, ({ request }) => {
        const token = new URL(request.url).searchParams.get("token")
        sentTokens = [...sentTokens, token]
        return respond({ request })
      })
    )
    items = {
      [`${ACME}/parent.json`]: { dependencies: [`${ACME}/child.json`] },
    }

    return resolveRegistryItems([parent], { config }).then(
      () => null,
      (error: Error) => error
    )
  }

  afterEach(() => {
    server.resetHandlers()
    sentTokens = []
  })

  it.each([401, 403, 404, 410, 500])(
    "should not show the added token on a %i response",
    async (status) => {
      for (const source of [pasted, configured]) {
        const error = await getDependencyError(source, () =>
          HttpResponse.json({}, { status })
        )

        expect(sentTokens.at(-1)).toBe("secret")
        expect(error?.message).toContain(`${ACME}/child.json`)
        expect(
          JSON.stringify({ ...error, message: error?.message })
        ).not.toContain("secret")
      }
    }
  )

  it.each([
    ["the connection fails", () => HttpResponse.error()],
    [
      "the server redirects forever",
      () =>
        new HttpResponse(null, {
          status: 302,
          headers: { location: `${ACME}/child.json` },
        }),
    ],
  ])("should not show the added token when %s", async (_label, respond) => {
    for (const source of [pasted, configured]) {
      const error = await getDependencyError(source, respond)

      expect(error).toBeInstanceOf(Error)
      expect(`${error?.message}${error?.stack}`).not.toContain("secret")
    }
  })

  it("should not show the added token when a redirect target fails", async () => {
    server.use(http.get(`${ACME}/moved.json`, () => HttpResponse.error()))

    for (const source of [pasted, configured]) {
      const error = await getDependencyError(source, ({ request }) =>
        HttpResponse.redirect(request.url.replace("child", "moved"), 302)
      )

      expect(error?.message).toContain("/moved.json")
      expect(`${error?.message}${error?.stack}`).not.toContain("secret")
    }
  })

  it("should not show the added token when the server repeats the URL", async () => {
    for (const source of [pasted, configured]) {
      const error = await getDependencyError(source, ({ request }) =>
        HttpResponse.json(
          { message: `Cannot GET ${new URL(request.url).search}` },
          { status: 500 }
        )
      )

      expect(JSON.stringify(error)).toContain("Cannot GET ?token=***")
      expect(JSON.stringify(error)).not.toContain("secret")
    }
  })

  it.each([200, 500])(
    "should not show the added token when a %i response is not JSON",
    async (status) => {
      for (const source of [pasted, configured]) {
        const error = await getDependencyError(
          source,
          ({ request }) =>
            new HttpResponse(`no ${new URL(request.url).search}`, {
              status,
              headers: { "content-type": "application/json" },
            })
        )

        expect(error?.message).toBe(`Invalid JSON from ${ACME}/child.json`)
      }
    }
  )
})
