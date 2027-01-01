import { promises as fs } from "fs"
import os from "os"
import path from "path"
import type { Config } from "@/src/get-config"
import { describe, expect, it, onTestFinished } from "vitest"

import { transformCss, updateCss } from "./update-css"

describe("updateCss", () => {
  const customDark = "@custom-variant dark (&:where(.dark, .dark *));"
  const compactDark = "@custom-variant dark(&:where(.dark, .dark *));"
  const existingDark = '@custom-variant dark (&:where([data-theme="dark"] *));'
  const otherVariant = "@custom-variant dark-mode (&:is(.night *));"

  it.each([
    {
      name: "uses the registry's dark variant instead of adding the default",
      existing: [],
      css: { [customDark]: {} },
      expected: customDark,
    },
    {
      name: "recognizes a padded registry variant",
      existing: [],
      css: { [`  ${customDark}  `]: {} },
      expected: customDark,
    },
    {
      name: "recognizes a variant name followed by a semicolon",
      existing: [],
      css: { "@custom-variant dark;": {} },
      expected: "@custom-variant dark;",
    },
    {
      name: "recognizes a variant without a space before its selector",
      existing: [],
      css: { [compactDark]: {} },
      expected: compactDark,
    },
    {
      name: "preserves a compact handwritten variant on reinstall",
      existing: [compactDark],
      css: { [customDark]: {} },
      expected: compactDark,
    },
    {
      name: "preserves a handwritten dark variant alongside other variants",
      existing: [otherVariant, existingDark],
      css: { [customDark]: {} },
      expected: existingDark,
    },
    {
      name: "adds the default dark variant when only another variant exists",
      existing: [otherVariant],
      css: {},
      expected: "@custom-variant dark (&:is(.dark *));",
    },
  ])("$name", async ({ existing, css, expected }) => {
    const cwd = await fs.mkdtemp(path.join(os.tmpdir(), "shadcn-update-css-"))
    onTestFinished(() => fs.rm(cwd, { recursive: true, force: true }))
    const tailwindCss = path.join(cwd, "globals.css")
    const config = { resolvedPaths: { cwd, tailwindCss } } as Config
    await fs.writeFile(
      tailwindCss,
      ['@import "tailwindcss";', ...existing].join("\n")
    )

    const install = () =>
      updateCss(css, config, {
        silent: true,
        tailwindVersion: "v4",
        cssVars: { light: { background: "white" } },
      })

    await install()
    const output = await fs.readFile(tailwindCss, "utf8")
    expect(output).toContain("--background: white")
    expect(output.match(/@custom-variant dark[\s(;].*/g)).toEqual([expected])
    for (const variant of existing) {
      expect(output).toContain(variant)
    }

    await install()
    expect(await fs.readFile(tailwindCss, "utf8")).toBe(output)
  })
})

describe("transformCss", () => {
  it("should add utility classes", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      "@utility content-auto": {
        "content-visibility": "auto",
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @utility content-auto {
          content-visibility: auto;
      }"
    `)
  })

  it("should add utility classes with pseudo-selectors", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      "@utility scrollbar-hidden": {
        "&::-webkit-scrollbar": {
          display: "none",
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @utility scrollbar-hidden {
        &::-webkit-scrollbar {
          display: none;
        }
      }"
    `)
  })

  it("should add parameterized utility classes", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      "@utility tab-*": {
        "tab-size": "--value([integer])",
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @utility tab-* {
          tab-size: --value([integer]);
      }"
    `)
  })

  it("should add component styles", async () => {
    const input = `@tailwind base;
@tailwind components;
@tailwind utilities;`

    const result = await transformCss(input, {
      "@layer components": {
        ".card": {
          "background-color": "var(--color-white)",
          "border-radius": "var(--rounded-lg)",
          padding: "var(--spacing-6)",
          "box-shadow": "var(--shadow-xl)",
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@tailwind base;
      @tailwind components;
      @tailwind utilities;

      @layer components {
        .card {
          background-color: var(--color-white);
          border-radius: var(--rounded-lg);
          padding: var(--spacing-6);
          box-shadow: var(--shadow-xl);
        }
      }"
    `)
  })

  it("should add base styles", async () => {
    const input = `@tailwind base;
@tailwind components;
@tailwind utilities;`

    const result = await transformCss(input, {
      "@layer base": {
        h1: {
          "font-size": "var(--text-2xl)",
        },
        h2: {
          "font-size": "var(--text-xl)",
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@tailwind base;
      @tailwind components;
      @tailwind utilities;

      @layer base {
        h1 {
          font-size: var(--text-2xl);
        }
        h2 {
          font-size: var(--text-xl);
        }
      }"
    `)
  })

  it("should update existing rules", async () => {
    const input = `@import "tailwindcss";

@layer components {
  .card {
    background-color: white;
    padding: 1rem;
  }
}`

    const result = await transformCss(input, {
      "@layer components": {
        ".card": {
          "background-color": "var(--color-white)",
          "border-radius": "var(--rounded-lg)",
          "box-shadow": "var(--shadow-xl)",
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @layer components {
        .card {
          background-color: var(--color-white);
          padding: 1rem;
          border-radius: var(--rounded-lg);
          box-shadow: var(--shadow-xl);
        }
      }"
    `)
  })

  it("should add multiple rules and types", async () => {
    const input = `@tailwind base;
@tailwind components;
@tailwind utilities;`

    const result = await transformCss(input, {
      "@utility content-auto": {
        "content-visibility": "auto",
      },
      "@layer components": {
        ".card": {
          "background-color": "var(--color-white)",
          "border-radius": "var(--rounded-lg)",
        },
      },
      "@layer base": {
        h1: {
          "font-size": "var(--text-2xl)",
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@tailwind base;
      @tailwind components;
      @tailwind utilities;

      @utility content-auto {
          content-visibility: auto;
      }

      @layer components {
        .card {
          background-color: var(--color-white);
          border-radius: var(--rounded-lg);
          }
      }

      @layer base {
        h1 {
          font-size: var(--text-2xl);
          }
      }"
    `)
  })

  it("should handle nested selectors with &", async () => {
    const input = `@tailwind base;
@tailwind components;
@tailwind utilities;`

    const result = await transformCss(input, {
      "@layer components": {
        ".button": {
          "background-color": "var(--color-primary)",
          "&:hover": {
            "background-color": "var(--color-primary-dark)",
          },
          "&:active": {
            "background-color": "var(--color-primary-darker)",
          },
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@tailwind base;
      @tailwind components;
      @tailwind utilities;

      @layer components {
        .button {
          background-color: var(--color-primary);
        }
        .button:hover {
          background-color: var(--color-primary-dark);
        }
        .button:active {
          background-color: var(--color-primary-darker);
        }
      }"
    `)
  })

  it("should prepend a bodiless @layer statement before imports", async () => {
    const input = `@import "tailwindcss";
@import "tw-animate-css";

@layer base {
  body {
    color: red;
  }
}`

    const result = await transformCss(input, {
      "@layer ui-sdk": {},
      "@layer base": {
        body: {
          "@apply bg-background": {},
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@layer ui-sdk;

      @import "tailwindcss";
      @import "tw-animate-css";

      @layer base {
        body {
          color: red;
          @apply bg-background;
        }
      }"
    `)
  })

  it("should not duplicate an existing @layer statement", async () => {
    const input = `@layer ui-sdk;

@import "tailwindcss";`

    const result = await transformCss(input, {
      "@layer ui-sdk": {},
    })

    expect(result).toBe(input)
  })

  it("should handle direct string content", async () => {
    const input = `@tailwind base;
@tailwind components;
@tailwind utilities;`

    const result = await transformCss(input, {
      "@layer base": {
        body: "font-family: var(--font-sans); line-height: 1.5;",
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@tailwind base;
      @tailwind components;
      @tailwind utilities;

      @layer base {
        body {
          font-family: var(--font-sans);
          line-height: 1.5;
        }
      }"
    `)
  })

  it("should handle nested at-rules", async () => {
    const input = `@tailwind base;
@tailwind components;
@tailwind utilities;`

    const result = await transformCss(input, {
      "@layer components": {
        "@media (min-width: 768px)": {
          ".card": {
            padding: "2rem",
          },
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@tailwind base;
      @tailwind components;
      @tailwind utilities;

      @layer components {

      @media (min-width: 768px) {
        .card {
          padding: 2rem;
      }
      }
      }"
    `)
  })

  it("should place keyframes under @theme inline directive", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      "@keyframes spin": {
        "0%": {
          transform: "rotate(0deg)",
        },
        "100%": {
          transform: "rotate(360deg)",
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @theme inline {
        @keyframes spin {
        0% {
          transform: rotate(0deg);
          }
        100% {
          transform: rotate(360deg);
          }
        }
      }"
    `)
  })

  it("should add plugin directive", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      '@plugin "foo"': {},
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @plugin \"foo\";"
    `)
  })

  it("should group plugins together after imports", async () => {
    const input = `@import "tailwindcss";

@layer base {
  body {
    font-family: sans-serif;
  }
}

@utility content-auto {
  content-visibility: auto;
}`

    const result = await transformCss(input, {
      '@plugin "foo"': {},
      '@plugin "bar"': {},
      "@layer components": {
        ".card": {
          padding: "1rem",
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @plugin \"foo\";
      @plugin \"bar\";

      @layer base {
        body {
          font-family: sans-serif;
        }
      }

      @utility content-auto {
        content-visibility: auto;
      }

      @layer components {
        .card {
          padding: 1rem;
        }
      }"
    `)
  })

  it("should not add duplicate plugins", async () => {
    const input = `@import "tailwindcss";

@plugin "foo";

@layer base {
  body {
    font-family: sans-serif;
  }
}`

    const result = await transformCss(input, {
      '@plugin "foo"': {},
      '@plugin "bar"': {},
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @plugin "foo";
      @plugin "bar";

      @layer base {
        body {
          font-family: sans-serif;
        }
      }"
    `)
  })

  it("should add plugin when no imports exist", async () => {
    const input = `@layer base {
  body {
    font-family: sans-serif;
  }
}`

    const result = await transformCss(input, {
      '@plugin "foo"': {},
    })

    expect(result).toMatchInlineSnapshot(`
      "
      @plugin \"foo\";

      @layer base {
        body {
          font-family: sans-serif;
        }
      }"
    `)
  })

  it("should handle plugins with quoted parameters", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      '@plugin "@tailwindcss/typography"': {},
      '@plugin "./custom-plugin.js"': {},
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @plugin \"@tailwindcss/typography\";
      @plugin \"./custom-plugin.js\";"
    `)
  })

  it("should handle plugins with complex parameters", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      '@plugin "tailwindcss/plugin"': {},
      '@plugin "@headlessui/tailwindcss"': {},
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @plugin \"tailwindcss/plugin\";
      @plugin \"@headlessui/tailwindcss\";"
    `)
  })

  it("should handle multiple imports with plugins", async () => {
    const input = `@import "tailwindcss";
@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap");`

    const result = await transformCss(input, {
      '@plugin "foo"': {},
      '@plugin "bar"': {},
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";
      @import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap");

      @plugin \"foo\";
      @plugin \"bar\";"
    `)
  })

  it("should add plugins to empty file", async () => {
    const input = ``

    const result = await transformCss(input, {
      '@plugin "foo"': {},
    })

    expect(result).toMatchInlineSnapshot(`
      "
      @plugin "foo";"
    `)
  })

  it("should maintain plugin order with existing plugins", async () => {
    const input = `@import "tailwindcss";

@plugin "existing-plugin";
@plugin "another-existing";`

    const result = await transformCss(input, {
      '@plugin "new-plugin"': {},
      '@plugin "final-plugin"': {},
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @plugin \"existing-plugin\";
      @plugin \"another-existing\";
      @plugin \"new-plugin\";
      @plugin \"final-plugin\";"
    `)
  })

  it("should automatically add quotes to unquoted plugin names", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      "@plugin foo-bar": {},
      "@plugin baz": {},
      "@plugin @tailwindcss/typography": {},
      "@plugin ./custom-plugin.js": {},
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @plugin "foo-bar";
      @plugin "baz";
      @plugin "@tailwindcss/typography";
      @plugin "./custom-plugin.js";"
    `)
  })

  it("should detect duplicate plugins regardless of quotes", async () => {
    const input = `@import "tailwindcss";

@plugin foo;
@plugin "bar";`

    const result = await transformCss(input, {
      "@plugin foo": {}, // Should detect this as duplicate
      "@plugin bar": {}, // Should detect this as duplicate
      "@plugin baz": {}, // Should add this one
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @plugin foo;
      @plugin "bar";
      @plugin "baz";"
    `)
  })

  it("should not double-quote already quoted plugin names", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      '@plugin "already-quoted"': {},
      "@plugin 'single-quoted'": {},
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @plugin "already-quoted";
      @plugin 'single-quoted';"
    `)
  })

  it("should add @import statements", async () => {
    const input = ``

    const result = await transformCss(input, {
      '@import "tailwindcss"': {},
      '@import "./styles/base.css"': {},
    })

    expect(result).toMatchInlineSnapshot(`
      "@import \"tailwindcss\";
      @import \"./styles/base.css\";"
    `)
  })

  it("should add @import with url() syntax", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      '@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap")':
        {},
      "@import url('./local-styles.css')": {},
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";
      @import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap");
      @import url('./local-styles.css');"
    `)
  })

  it("should not duplicate existing @import statements", async () => {
    const input = `@import "tailwindcss";
@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap");
@import "./styles/base.css";`

    const result = await transformCss(input, {
      '@import "tailwindcss"': {}, // Should not duplicate
      '@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap")':
        {}, // Should not duplicate
      '@import "./styles/base.css"': {}, // Should not duplicate
      '@import "./styles/new.css"': {}, // Should add this one
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";
      @import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap");
      @import "./styles/base.css";
      @import "./styles/new.css";"
    `)
  })

  it("should handle @import with media queries", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      '@import "print-styles.css" print': {},
      '@import url("mobile.css") screen and (max-width: 768px)': {},
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";
      @import "print-styles.css" print;
      @import url("mobile.css") screen and (max-width: 768px);"
    `)
  })

  it("should place imports before plugins and other content", async () => {
    const input = `@layer base {
  body {
    font-family: sans-serif;
  }
}`

    const result = await transformCss(input, {
      '@import "tailwindcss"': {},
      '@plugin "foo"': {},
      "@layer components": {
        ".card": {
          padding: "1rem",
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @plugin "foo";

      @layer base {
        body {
          font-family: sans-serif;
        }
      }

      @layer components {
        .card {
          padding: 1rem;
        }
      }"
    `)
  })

  it("should handle @apply within rules", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      "@layer base": {
        "*": {
          "@apply border-border outline-ring/70": {},
        },
        h1: {
          "@apply text-2xl font-bold": {},
          color: "red",
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @layer base {
        * {
          @apply border-border outline-ring/70;
        }
        h1 {
          @apply text-2xl font-bold;
          color: red;
        }
      }"
    `)
  })

  it("should handle at-rules with empty body", async () => {
    const input = ``

    const result = await transformCss(input, {
      "@tailwind base": {},
      "@tailwind components": {},
      "@tailwind utilities": {},
      "@layer components": {
        ".btn": {
          "@apply px-4 py-2 rounded": {},
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "
      @tailwind base;

      @tailwind components;

      @tailwind utilities;

      @layer components {
        .btn {
          @apply px-4 py-2 rounded;
        }
      }"
    `)
  })

  it("should handle empty CSS rules", async () => {
    const input = ``

    const result = await transformCss(input, {
      ".empty-rule": {},
      ".rule-with-content": {
        padding: "1rem",
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "
        .empty-rule {}
        .rule-with-content {
          padding: 1rem;
      }"
    `)
  })

  it("should handle comprehensive CSS with plugins", async () => {
    const input = `@import "tailwindcss";
@import url("fonts.css");

@layer base {
  * {
    box-sizing: border-box;
  }
}

@utility content-auto {
  content-visibility: auto;
}

@keyframes fade {
  from { opacity: 0; }
  to { opacity: 1; }
}`

    const result = await transformCss(input, {
      '@plugin "@tailwindcss/typography"': {},
      '@plugin "./custom"': {},
      "@layer components": {
        ".btn": {
          padding: "0.5rem 1rem",
          "&:hover": {
            "background-color": "blue",
          },
        },
      },
      "@utility animate-fast": {
        "animation-duration": "0.1s",
      },
      "@keyframes spin-fast": {
        "0%": { transform: "rotate(0deg)" },
        "100%": { transform: "rotate(360deg)" },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";
      @import url("fonts.css");

      @plugin \"@tailwindcss/typography\";
      @plugin \"./custom\";

      @layer base {
        * {
          box-sizing: border-box;
        }
      }

      @utility content-auto {
        content-visibility: auto;
      }

      @keyframes fade {
        from { opacity: 0; }
        to { opacity: 1; }
      }

      @layer components {
        .btn {
          padding: 0.5rem 1rem;
        }
        .btn:hover {
          background-color: blue;
        }
      }

      @utility animate-fast {
          animation-duration: 0.1s;
      }

      @theme inline {
        @keyframes spin-fast {
        0% {
          transform: rotate(0deg);
          }
        100% {
          transform: rotate(360deg);
          }
        }
      }"
    `)
  })

  it("should add base layer styles from registry:style css field", async () => {
    const input = `@import "tailwindcss";`

    // This is the exact shape from the registry:style index item.
    const result = await transformCss(input, {
      '@import "tw-animate-css"': {},
      '@import "shadcn/tailwind.css"': {},
      "@layer base": {
        "*": {
          "@apply border-border outline-ring/50": {},
        },
        body: {
          "@apply bg-background text-foreground": {},
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";
      @import "tw-animate-css";
      @import "shadcn/tailwind.css";

      @layer base {
        * {
          @apply border-border outline-ring/50;
        }
        body {
          @apply bg-background text-foreground;
        }
      }"
    `)
  })

  it("should not duplicate base layer styles if already present", async () => {
    const input = `@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground;
  }
}`

    const result = await transformCss(input, {
      '@import "tw-animate-css"': {},
      '@import "shadcn/tailwind.css"': {},
      "@layer base": {
        "*": {
          "@apply border-border outline-ring/50": {},
        },
        body: {
          "@apply bg-background text-foreground": {},
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";
      @import "tw-animate-css";
      @import "shadcn/tailwind.css";

      @layer base {
        * {
          @apply border-border outline-ring/50;
        }
        body {
          @apply bg-background text-foreground;
        }
      }"
    `)
  })

  it("should handle @apply inside @utility", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      "@utility custom-btn": {
        "@apply px-4 py-2 rounded-md": {},
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @utility custom-btn {
          @apply px-4 py-2 rounded-md;
      }"
    `)
  })

  it("should handle @apply mixed with declarations inside @utility", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      "@utility custom-card": {
        "@apply bg-white shadow-md": {},
        "border-radius": "0.5rem",
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @utility custom-card {
          @apply bg-white shadow-md;
          border-radius: 0.5rem;
      }"
    `)
  })

  it("should handle multiple @apply inside @utility", async () => {
    const input = `@import "tailwindcss";`

    const result = await transformCss(input, {
      "@utility custom-input": {
        "@apply border border-gray-300 rounded-md": {},
        "@apply focus:ring-2 focus:ring-blue-500": {},
        padding: "0.5rem",
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @utility custom-input {
          @apply border border-gray-300 rounded-md;
          @apply focus:ring-2 focus:ring-blue-500;
          padding: 0.5rem;
      }"
    `)
  })

  it("should add @apply to existing @utility", async () => {
    const input = `@import "tailwindcss";

@utility custom-alert {
    font-size: 1rem;
}`

    const result = await transformCss(input, {
      "@utility custom-alert": {
        "@apply font-bold text-red-500": {},
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @utility custom-alert {
          font-size: 1rem;
          @apply font-bold text-red-500;
      }"
    `)
  })

  it("should not duplicate @apply inside existing @utility", async () => {
    const input = `@import "tailwindcss";

@utility custom-badge {
    @apply inline-flex items-center;
    font-size: 0.75rem;
}`

    const result = await transformCss(input, {
      "@utility custom-badge": {
        "@apply inline-flex items-center": {},
        "font-size": "0.875rem",
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @utility custom-badge {
          @apply inline-flex items-center;
          font-size: 0.875rem;
      }"
    `)
  })

  it("should merge @apply directives in the same rule instead of duplicating", async () => {
    const input = `@import "tailwindcss";

@layer base {
  body {
    @apply bg-background text-foreground;
  }
}`

    const result = await transformCss(input, {
      "@layer base": {
        body: {
          "@apply font-sans": {},
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @layer base {
        body {
          @apply bg-background text-foreground font-sans;
        }
      }"
    `)
  })

  it("should resolve conflicting tailwind classes when merging @apply", async () => {
    const input = `@import "tailwindcss";

@layer base {
  body {
    @apply bg-background font-serif text-foreground;
  }
}`

    const result = await transformCss(input, {
      "@layer base": {
        body: {
          "@apply font-mono": {},
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @layer base {
        body {
          @apply bg-background text-foreground font-mono;
        }
      }"
    `)
  })

  it("should not duplicate @apply classes that already exist", async () => {
    const input = `@import "tailwindcss";

@layer base {
  body {
    @apply bg-background text-foreground font-sans;
  }
}`

    const result = await transformCss(input, {
      "@layer base": {
        body: {
          "@apply font-sans": {},
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @layer base {
        body {
          @apply bg-background text-foreground font-sans;
        }
      }"
    `)
  })

  it("should replace existing keyframes instead of duplicating", async () => {
    const input = `@import "tailwindcss";

@theme inline {
  @keyframes skeleton {
    to {
      background-position: "-100% 0";
    }
  }
}`

    const result = await transformCss(input, {
      "@keyframes skeleton": {
        to: {
          "background-position": "-200% 0",
        },
      },
    })

    expect(result).toMatchInlineSnapshot(`
      "@import "tailwindcss";

      @theme inline {
        @keyframes skeleton {
        to {
          background-position: -200% 0;
          }
        }
      }"
    `)
  })
})
