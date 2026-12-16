import { type Registry } from "shadcn/schema"

export const hooks: Registry["items"] = [
  {
    name: "use-mobile",
    type: "registry:hook",
    files: [
      {
        path: "hooks/use-mobile.ts",
        type: "registry:hook",
      },
    ],
  },
  {
    name: "use-highlighted-code",
    type: "registry:hook",
    dependencies: ["shiki"],
    files: [
      {
        path: "hooks/use-highlighted-code.ts",
        type: "registry:hook",
      },
      {
        path: "lib/highlighter.tsx",
        type: "registry:lib",
      },
    ],
  },
  {
    name: "use-thunder",
    type: "registry:hook",
    description:
      "Pointer-origin lightning for the taichi style's thunder-press effect.",
    files: [
      {
        path: "hooks/use-thunder.ts",
        type: "registry:hook",
      },
    ],
  },
]
