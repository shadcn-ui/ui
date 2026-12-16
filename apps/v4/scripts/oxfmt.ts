// Formats generated source with oxfmt using the repo's .oxfmtrc.json, the same
// config `pnpm format:write` uses. oxfmt's `format()` does not load config
// files itself, so this reads it once and resolves paths against the config.
import { promises as fs } from "fs"
import { format, type FormatOptions } from "oxfmt"
import path from "path"
import { fileURLToPath } from "url"

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../.."
)
const CONFIG_PATH = path.join(REPO_ROOT, ".oxfmtrc.json")

let optionsPromise: Promise<FormatOptions> | null = null

async function loadOptions(): Promise<FormatOptions> {
  const {
    $schema: _schema,
    ignorePatterns: _ignorePatterns,
    ...options
  } = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"))

  // The stylesheet is relative to the config file; make it absolute so
  // callers can run from any working directory.
  if (options.sortTailwindcss?.stylesheet) {
    options.sortTailwindcss.stylesheet = path.resolve(
      REPO_ROOT,
      options.sortTailwindcss.stylesheet
    )
  }

  return options
}

export async function formatWithOxfmt(content: string, filePath: string) {
  optionsPromise ??= loadOptions()
  const { code, errors } = await format(filePath, content, await optionsPromise)

  if (errors.length > 0) {
    throw new Error(
      `oxfmt failed for ${filePath}:\n${errors.map((error) => error.message).join("\n")}`
    )
  }

  return code
}
