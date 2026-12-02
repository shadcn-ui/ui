import type { source } from "@/lib/source"

export type PageTreeNode = (typeof source.pageTree)["children"][number]
export type PageTreeFolder = Extract<PageTreeNode, { type: "folder" }>
export type PageTreePage = Extract<PageTreeNode, { type: "page" }>

// Recursively find all pages in a folder tree.
export function getAllPagesFromFolder(folder: PageTreeFolder): PageTreePage[] {
  const pages: PageTreePage[] = []

  for (const child of folder.children) {
    if (child.type === "page") {
      pages.push(child)
    } else if (child.type === "folder") {
      pages.push(...getAllPagesFromFolder(child))
    }
  }

  return pages
}

// Get the pages from a folder, handling nested base folders (radix/base).
export function getPagesFromFolder(
  folder: PageTreeFolder,
  currentBase: string
): PageTreePage[] {
  // For the components and AI Elements folders, find the base subfolder.
  if (
    folder.$id === "components" ||
    folder.name === "Components" ||
    folder.$id === "ai-elements" ||
    folder.name === "AI Elements"
  ) {
    for (const child of folder.children) {
      if (child.type === "folder") {
        // Match by $id or by name.
        const isRadix = child.$id === "radix" || child.name === "Radix UI"
        const isBase = child.$id === "base" || child.name === "Base UI"
        const isReactAria = child.$id === "aria" || child.name === "React Aria"
        const isUiSdk = child.$id === "ui-sdk" || child.name === "UI SDK"

        if (
          (currentBase === "radix" && isRadix) ||
          (currentBase === "base" && isBase) ||
          (currentBase === "aria" && isReactAria) ||
          (currentBase === "ui-sdk" && isUiSdk)
        ) {
          return withAiElementsIntroduction(
            folder,
            child.children.filter((c): c is PageTreePage => c.type === "page")
          )
        }
      }
    }

    // Fallback: return all pages from nested folders.
    return withAiElementsIntroduction(
      folder,
      getAllPagesFromFolder(folder).filter(
        (page) =>
          !page.url.endsWith("/components") &&
          !page.url.endsWith("/ai-elements")
      )
    )
  }

  // For other folders, return direct page children.
  return folder.children.filter(
    (child): child is PageTreePage => child.type === "page"
  )
}

function withAiElementsIntroduction(
  folder: PageTreeFolder,
  pages: PageTreePage[]
): PageTreePage[] {
  if (folder.$id !== "ai-elements" && folder.name !== "AI Elements") {
    return pages
  }

  const index = folder.children.find(
    (child): child is PageTreePage =>
      child.type === "page" && child.url === "/docs/ai-elements"
  )

  if (!index) {
    return pages
  }

  return [{ ...index, name: "Introduction" }, ...pages]
}

// Get current base (radix, base, aria, or ui-sdk) from pathname.
export function getCurrentBase(pathname: string): string {
  const baseMatch = pathname.match(
    /\/docs\/(?:components|ai-elements)\/(radix|base|aria|ui-sdk)\//
  )
  return baseMatch ? baseMatch[1] : "base" // Default to base.
}
