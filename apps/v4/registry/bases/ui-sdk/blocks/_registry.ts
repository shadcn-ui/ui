import { type Registry } from "shadcn/schema"

export const blocks: Registry["items"] = [
  {
    name: "preview-02",
    title: "Preview 02",
    type: "registry:block",
    registryDependencies: [
      "button",
      "dialog",
      "dropdown-menu",
      "select",
      "tabs",
      "tooltip",
    ],
    files: [
      {
        path: "blocks/preview-02/index.tsx",
        type: "registry:block",
      },
    ],
  },
]
