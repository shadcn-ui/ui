import { promises as fs } from "fs"
import os from "os"
import path from "path"
import {
  McpServer,
  type CallToolResult,
  type ServerContext,
} from "@modelcontextprotocol/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { createServer } from "./index"

type ToolHandler = (
  args: Record<string, unknown>,
  ctx: ServerContext
) => Promise<CallToolResult>

function getToolHandlers(options?: Parameters<typeof createServer>[0]) {
  const handlers = new Map<string, ToolHandler>()
  const original = McpServer.prototype.registerTool
  const spy = vi
    .spyOn(McpServer.prototype, "registerTool")
    .mockImplementation(function (this: McpServer, ...args: any[]) {
      handlers.set(args[0], args[2])
      return (original as any).apply(this, args)
    })

  createServer(options)
  spy.mockRestore()

  return handlers
}

function getText(result: CallToolResult) {
  return result.content
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("\n")
}

describe("createServer", () => {
  let projectDir: string

  beforeEach(async () => {
    projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "shadcn-mcp-cwd-"))
    await fs.writeFile(
      path.join(projectDir, "components.json"),
      JSON.stringify({
        registries: {
          "@acme": "https://acme.com/r/{name}.json",
        },
      })
    )
    // Lets the package runner be detected from the project directory.
    await fs.writeFile(path.join(projectDir, "bun.lock"), "")
  })

  afterEach(async () => {
    await fs.rm(projectDir, { recursive: true, force: true })
  })

  it("reads registries and the package manager from the cwd option", async () => {
    expect(process.cwd()).not.toBe(projectDir)

    const handlers = getToolHandlers({ cwd: projectDir })
    const result = await handlers.get("get_project_registries")!(
      {},
      {} as ServerContext
    )
    const text = getText(result)

    expect(result.isError).toBeFalsy()
    expect(text).toContain("- @acme")
    expect(text).toMatch(/`bunx shadcn@\S+ view @name-of-registry`/)
  })

  it("returns the add command for the cwd option", async () => {
    const handlers = getToolHandlers({ cwd: projectDir })
    const result = await handlers.get("get_add_command_for_items")!(
      { items: ["@acme/button"] },
      {} as ServerContext
    )

    expect(getText(result)).toMatch(/^bunx shadcn@\S+ add @acme\/button$/)
  })
})
