#!/usr/bin/env node
import { add } from "@/src/commands/add"
import { apply } from "@/src/commands/apply"
import { build } from "@/src/commands/build"
import { diff } from "@/src/commands/diff"
import { docs } from "@/src/commands/docs"
import { eject } from "@/src/commands/eject"
import { info } from "@/src/commands/info"
import { init } from "@/src/commands/init"
import { mcp } from "@/src/commands/mcp"
import { migrate } from "@/src/commands/migrate"
import { preset } from "@/src/commands/preset"
import { registry } from "@/src/commands/registry"
import { search } from "@/src/commands/search"
import { view } from "@/src/commands/view"
import { logger } from "@shadcn/registry/internal/logger"
import { Command } from "commander"

import packageJson from "../package.json"

process.on("SIGINT", () => process.exit(0))
process.on("SIGTERM", () => process.exit(0))

async function main() {
  const program = new Command()
    .name("shadcn")
    .description("build your component library")
    .version(
      packageJson.version || "1.0.0",
      "-v, --version",
      "display the version number"
    )

  program
    .addCommand(init)
    .addCommand(apply)
    .addCommand(add)
    .addCommand(diff)
    .addCommand(docs)
    .addCommand(view)
    .addCommand(search)
    .addCommand(migrate)
    .addCommand(eject)
    .addCommand(info)
    .addCommand(build)
    .addCommand(mcp)
    .addCommand(preset)
    .addCommand(registry)

  let activeCommand: Command | undefined
  program.hook("preAction", (_, actionCommand) => {
    activeCommand = actionCommand
  })
  program.hook("postAction", () => {
    activeCommand = undefined
  })

  // A prompt never settles once stdin closes, so Node would exit with code 0.
  process.once("beforeExit", () => {
    if (!activeCommand) {
      return
    }

    const flags = getUnusedPromptFlags(activeCommand)
    logger.break()
    logger.error("Command stopped: no input available to answer the prompt.")
    logger.error(
      flags.length
        ? `Run it in an interactive terminal, or see if one of these flags applies: ${flags.join(", ")}.`
        : "Run it in an interactive terminal."
    )
    logger.error("Use --help to see all available flags.")
    logger.break()
    process.exitCode = 1
  })

  await program.parseAsync()
}

// Flags that answer a prompt.
const PROMPT_FLAGS = [
  "--yes",
  "--overwrite",
  "--force",
  "--template",
  "--base",
  "--preset",
  "--monorepo",
  "--no-monorepo",
  "--reinstall",
  "--no-reinstall",
]

function getUnusedPromptFlags(command: Command) {
  return command.options
    .filter(
      (option) =>
        PROMPT_FLAGS.includes(option.long ?? "") &&
        command.getOptionValueSource(option.attributeName()) !== "cli"
    )
    .map((option) => option.long)
}

main()

export * from "@shadcn/registry/internal/registry/api"
export * from "./utils/registry-api"
