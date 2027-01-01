import { type Registry } from "shadcn/schema"

export const examples: Registry["items"] = [
  {
    name: "button-example",
    title: "Button",
    type: "registry:example",
    registryDependencies: ["button", "example"],
    files: [
      {
        path: "examples/button-example.tsx",
        type: "registry:example",
      },
    ],
  },
  {
    name: "dialog-example",
    title: "Dialog",
    type: "registry:example",
    registryDependencies: [
      "button",
      "dialog",
      "select",
      "tabs",
      "tooltip",
      "example",
    ],
    files: [
      {
        path: "examples/dialog-example.tsx",
        type: "registry:example",
      },
    ],
  },
  {
    name: "dropdown-menu-example",
    title: "Dropdown Menu",
    type: "registry:example",
    registryDependencies: ["button", "dialog", "dropdown-menu", "example"],
    files: [
      {
        path: "examples/dropdown-menu-example.tsx",
        type: "registry:example",
      },
    ],
  },
  {
    name: "select-example",
    title: "Select",
    type: "registry:example",
    registryDependencies: ["button", "dialog", "select", "example"],
    files: [
      {
        path: "examples/select-example.tsx",
        type: "registry:example",
      },
    ],
  },
  {
    name: "tabs-example",
    title: "Tabs",
    type: "registry:example",
    registryDependencies: ["button", "dropdown-menu", "tabs", "example"],
    files: [
      {
        path: "examples/tabs-example.tsx",
        type: "registry:example",
      },
    ],
  },
  {
    name: "tooltip-example",
    title: "Tooltip",
    type: "registry:example",
    registryDependencies: ["button", "tooltip", "example"],
    files: [
      {
        path: "examples/tooltip-example.tsx",
        type: "registry:example",
      },
    ],
  },
]
