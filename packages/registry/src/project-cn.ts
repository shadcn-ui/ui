import path from "path"
import { parseTransformInput } from "@/src/codemod/parse"
import { type Config } from "@/src/get-config"
import { types as t } from "@babel/core"
import fs from "fs-extra"

const UTILS_EXTENSIONS = [".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs"]

// Whether the project's `aliases.utils` module defines its own, configured
// `cn` (built with extendTailwindMerge, createTailwindMerge or cn/config),
// rather than re-exporting the `cn` package. A project that configures its
// merge expects registry components to use it. The stock
// `twMerge(clsx(inputs))` helper of older projects does not count: the
// package behaves the same, so those projects keep importing the package.
export async function hasProjectCn(config: Config) {
  if (!config.aliases?.utils) {
    return false
  }

  const file = await findUtilsFile(config.resolvedPaths?.utils)
  if (!file) {
    return false
  }

  return definesOwnCn(await fs.readFile(file, "utf8"))
}

export function definesOwnCn(code: string) {
  const ast = parseTransformInput(code)
  if (!ast) {
    return false
  }

  // Local bindings imported from the `cn` package.
  const fromCnPackage = new Set<string>()
  let exportsCn = false
  let reexportsCnPackage = false
  let configuresMerge = false

  for (const statement of ast.program.body) {
    if (statement.type === "ImportDeclaration") {
      if (statement.source.value === "cn") {
        for (const specifier of statement.specifiers) {
          fromCnPackage.add(specifier.local.name)
        }
      }
      if (importsMergeFactory(statement)) {
        configuresMerge = true
      }
      continue
    }

    if (statement.type === "ExportAllDeclaration") {
      if (statement.source.value === "cn") {
        reexportsCnPackage = true
      }
      continue
    }

    if (statement.type !== "ExportNamedDeclaration") {
      continue
    }

    const declaration = statement.declaration
    if (declaration) {
      if (
        (declaration.type === "FunctionDeclaration" &&
          declaration.id?.name === "cn") ||
        (declaration.type === "VariableDeclaration" &&
          declaration.declarations.some(
            (d) => d.id.type === "Identifier" && d.id.name === "cn"
          ))
      ) {
        exportsCn = true
      }
      continue
    }

    for (const specifier of statement.specifiers) {
      if (
        specifier.type !== "ExportSpecifier" ||
        getName(specifier.exported) !== "cn"
      ) {
        continue
      }

      if (
        statement.source?.value === "cn" ||
        (!statement.source && fromCnPackage.has(specifier.local.name))
      ) {
        reexportsCnPackage = true
      } else {
        exportsCn = true
      }
    }
  }

  return exportsCn && !reexportsCnPackage && configuresMerge
}

// Whether a file being written is the project's utils module itself, which
// must never import `cn` from its own alias.
export function isUtilsFile(filePath: string, config: Config) {
  const utils = config.resolvedPaths?.utils
  if (!utils) {
    return false
  }

  const withoutExtension = filePath.replace(/\.[cm]?[jt]sx?$/, "")
  return (
    path.resolve(withoutExtension) === path.resolve(utils) ||
    path.resolve(withoutExtension) === path.resolve(utils, "index")
  )
}

function importsMergeFactory(statement: t.ImportDeclaration) {
  if (statement.source.value === "cn/config") {
    return true
  }

  return (
    statement.source.value === "tailwind-merge" &&
    statement.specifiers.some(
      (specifier) =>
        specifier.type === "ImportSpecifier" &&
        ["extendTailwindMerge", "createTailwindMerge"].includes(
          getName(specifier.imported)
        )
    )
  )
}

async function findUtilsFile(resolvedPath?: string) {
  if (!resolvedPath) {
    return null
  }

  const candidates = [
    resolvedPath,
    ...UTILS_EXTENSIONS.map((extension) => `${resolvedPath}${extension}`),
    ...UTILS_EXTENSIONS.map((extension) =>
      path.join(resolvedPath, `index${extension}`)
    ),
  ]

  for (const candidate of candidates) {
    if (
      (await fs.pathExists(candidate)) &&
      (await fs.stat(candidate)).isFile()
    ) {
      return candidate
    }
  }

  return null
}

function getName(node: t.Identifier | t.StringLiteral) {
  return node.type === "Identifier" ? node.name : node.value
}
