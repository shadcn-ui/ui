#!/usr/bin/env bash
# Builds every item in ./registry.json and installs each into a fresh scratch
# app, failing on any validation, build or install error.
# SHADCN overrides the CLI command (default: npx shadcn@latest).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SHADCN="${SHADCN:-npx --yes shadcn@latest}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

cd "$ROOT"
$SHADCN registry validate ./registry.json
$SHADCN build ./registry.json -o "$WORK/out"

for item in "$WORK"/out/*.json; do
  name="$(basename "$item" .json)"
  [ "$name" = registry ] && continue
  app="$WORK/app-$name"
  mkdir -p "$app/src/app" "$app/src/lib"
  echo '{"name":"smoke","private":true}' > "$app/package.json"
  echo '{"compilerOptions":{"baseUrl":".","paths":{"@/*":["./src/*"]},"jsx":"preserve"}}' > "$app/tsconfig.json"
  echo '@import "tailwindcss";' > "$app/src/app/globals.css"
  echo '{"$schema":"https://ui.shadcn.com/schema.json","style":"new-york","rsc":true,"tsx":true,"tailwind":{"config":"","css":"src/app/globals.css","baseColor":"neutral","cssVariables":true},"aliases":{"components":"@/components","utils":"@/lib/utils","ui":"@/components/ui","lib":"@/lib","hooks":"@/hooks"}}' > "$app/components.json"
  echo 'export function cn(...a: string[]) { return a.join(" ") }' > "$app/src/lib/utils.ts"
  echo "installing $name"
  $SHADCN add "$item" --yes --cwd "$app"
  find "$app/src/components" -type f | grep -q . || { echo "no files installed for $name" >&2; exit 1; }
done
echo "ok"
