#!/usr/bin/env bash
set -euo pipefail

script="$(cd "$(dirname "$0")" && pwd)/vulnerabilidades.sh"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/bin" "$work/projeto"

cat > "$work/bin/gh" <<'FAKE'
#!/usr/bin/env bash
echo "da main"
FAKE

cat > "$work/bin/npm" <<'FAKE'
#!/usr/bin/env bash
found=$PR
[ "${*: -1}" = "." ] || found=$MAIN
if [ "$found" = "quebrou" ]; then
  echo '{"error": {"code": "ENOLOCK"}}'
  exit 1
fi
jq -n --arg found "$found" '{vulnerabilities: ([$found | splits(" ") | select(. != "") | split(":")
  | {key: .[0], value: {via: [{name: .[0], url: "aviso-\(.[0])", severity: .[1]}, "outro-pacote"]}}] | from_entries)}'
[ -z "$found" ]
FAKE
chmod +x "$work/bin/"*

check() {
  local name=$1 expected=$2 text=$3 result=passa
  (cd "$work/projeto" && PATH="$work/bin:$PATH" GITHUB_REPOSITORY=dono/repo \
    GITHUB_REF=${REF:-refs/pull/1/merge} PR=$PR MAIN=$MAIN bash "$script") > "$work/output" 2>&1 ||
    result=barra
  if [ "$result" = "$expected" ] && grep -qF -- "$text" "$work/output"; then
    echo "ok: $name"
  else
    echo "::error title=Vulnerabilidades::$name: esperava \"$expected\" com \"$text\", veio \"$result\""
    cat "$work/output"
    touch "$work/failed"
  fi
}

PR="" MAIN="" check "pacote sem alerta passa" passa "Nenhuma vulnerabilidade nova."
PR="vite:high" MAIN="vite:high" check "pacote com alerta que já está na main só avisa" passa "::warning title=Vulnerabilidade que já está na main::vite aviso-vite."
PR="vite:high react:critical" MAIN="vite:high" check "pacote com alerta que o PR trouxe barra" barra "::error title=Vulnerabilidade::react aviso-react"
PR="vite:moderate" MAIN="" check "alerta moderado de pacote não barra" passa "Nenhuma vulnerabilidade nova."
PR="vite:high" MAIN="vite:high" REF=refs/heads/main check "na main, qualquer alerta grave de pacote barra" barra "::error title=Vulnerabilidade::vite"
PR="quebrou" MAIN="" check "auditoria dos pacotes que não roda barra" barra ""

[ ! -e "$work/failed" ]
