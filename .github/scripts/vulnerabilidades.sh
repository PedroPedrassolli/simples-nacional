#!/usr/bin/env bash
set -euo pipefail

folder=$(basename "$PWD")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

vulnerable_packages() {
  npm audit --omit=dev --json --prefix "$1" > "$work/report.json" || true
  jq -rn 'input.vulnerabilities
    | [.[].via[] | objects | select(.severity == "high" or .severity == "critical") | "\(.name) \(.url)"]
    | unique[]' "$work/report.json"
}

vulnerable_packages . > "$work/here"
: > "$work/main"

if [ "$GITHUB_REF" != "refs/heads/main" ]; then
  for file in package.json package-lock.json; do
    gh api "repos/$GITHUB_REPOSITORY/contents/$folder/$file?ref=main" \
      -H "Accept: application/vnd.github.raw+json" > "$work/$file"
  done
  vulnerable_packages "$work" > "$work/main"
fi

export LC_ALL=C
known=$(comm -12 "$work/here" "$work/main" | paste -sd ',')
new=$(comm -23 "$work/here" "$work/main" | paste -sd ',')

if [ -n "$known" ]; then
  echo "::warning title=Vulnerabilidade que já está na main::$known. Não segura este PR; o Dependabot traz a correção."
fi

if [ -n "$new" ]; then
  echo "::error title=Vulnerabilidade::$new"
  exit 1
fi

echo "Nenhuma vulnerabilidade nova."
