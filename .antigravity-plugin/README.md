# shadcn/ui Plugin for Antigravity

Official Antigravity plugin for **shadcn/ui**. Gives coding agents deep project context, direct registry browsing and installation via MCP, and complete workflow skills.

---

## Features

### 1. Model Context Protocol (MCP) Server
Runs `npx shadcn@latest mcp` to expose live registry tools:
* `get_project_registries`: Read registries configured in `components.json`.
* `search_items_in_registries`: Fuzzy search components and blocks across registries.
* `list_items_in_registries`: Enumerate items in registries.
* `view_items_in_registries`: Fetch full source code of components.
* `get_item_examples_from_registries`: Find demos and usage examples.
* `get_add_command_for_items`: Generate install commands.
* `get_audit_checklist`: Component verification checklist.

### 2. On-Demand Skills
* `shadcn`: Complete guide for CLI commands (`init`, `add`, `search`, `diff`, `info`), theming, design systems, rules, and registries.
* `migrate-radix-to-base`: Step-by-step guidance for migrating Radix UI primitives to Base UI.

---

## Suggested Prompts

* *"Search and install components from the shadcn registry"*
* *"Build a responsive settings form with validation using shadcn"*
* *"Audit installed shadcn components and dependencies"*
