import { type Registry } from "shadcn/schema"

export const ui: Registry["items"] = [
  {
    name: "button",
    type: "registry:ui",
    files: [
      {
        path: "ui/button.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://ui.shadcn.com/docs/components/ui-sdk/button",
        examples:
          "https://ui.shadcn.com/code/apps/v4/registry/bases/ui-sdk/examples/button-example.tsx",
        api: "https://ui-sdk.dev/docs/react/components/button",
      },
    },
  },
  {
    name: "dialog",
    type: "registry:ui",
    registryDependencies: ["button"],
    files: [
      {
        path: "ui/dialog.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://ui.shadcn.com/docs/components/ui-sdk/dialog",
        examples:
          "https://ui.shadcn.com/code/apps/v4/registry/bases/ui-sdk/examples/dialog-example.tsx",
        api: "https://ui-sdk.dev/docs/react/components/dialog",
      },
    },
  },
  {
    name: "dropdown-menu",
    type: "registry:ui",
    files: [
      {
        path: "ui/dropdown-menu.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://ui.shadcn.com/docs/components/ui-sdk/dropdown-menu",
        examples:
          "https://ui.shadcn.com/code/apps/v4/registry/bases/ui-sdk/examples/dropdown-menu-example.tsx",
        api: "https://ui-sdk.dev/docs/react/components/menu",
      },
    },
  },
  {
    name: "select",
    type: "registry:ui",
    files: [
      {
        path: "ui/select.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://ui.shadcn.com/docs/components/ui-sdk/select",
        examples:
          "https://ui.shadcn.com/code/apps/v4/registry/bases/ui-sdk/examples/select-example.tsx",
        api: "https://ui-sdk.dev/docs/react/components/select",
      },
    },
  },
  {
    name: "tabs",
    type: "registry:ui",
    files: [
      {
        path: "ui/tabs.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://ui.shadcn.com/docs/components/ui-sdk/tabs",
        examples:
          "https://ui.shadcn.com/code/apps/v4/registry/bases/ui-sdk/examples/tabs-example.tsx",
        api: "https://ui-sdk.dev/docs/react/components/tabs",
      },
    },
  },
  {
    name: "tooltip",
    type: "registry:ui",
    files: [
      {
        path: "ui/tooltip.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://ui.shadcn.com/docs/components/ui-sdk/tooltip",
        examples:
          "https://ui.shadcn.com/code/apps/v4/registry/bases/ui-sdk/examples/tooltip-example.tsx",
        api: "https://ui-sdk.dev/docs/react/components/tooltip",
      },
    },
  },
]
