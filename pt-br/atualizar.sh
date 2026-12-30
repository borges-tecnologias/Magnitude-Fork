#!/usr/bin/env bash
# Traz a última versão estável do Magnitude original e lista só as frases novas para traduzir.
set -euo pipefail
cd "$(dirname "$0")/.."
upstream="https://github.com/magnitudedev/magnitude"
atual="$(bun -p 'require("./packages/launcher/package.json").version')"
# Só versões estáveis: o motor de inferência é baixado da release com o mesmo número.
nova="$(git ls-remote --tags --refs "$upstream" 'refs/tags/@magnitudedev/cli@*' | sed 's/.*cli@//' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+$' | sort -V | tail -1)"
[ -n "$nova" ] || { echo "Não foi possível ler as versões do projeto original." >&2; exit 1; }
if [ "$(printf '%s\n' "$atual" "$nova" | sort -V | tail -1)" = "$atual" ]; then echo "Já está na última versão: $atual"; exit 0; fi

echo "Nova versão: $nova (atual: $atual)"
[ "${1:-}" != --verificar ] || exit 0
[ -z "$(git status --porcelain)" ] || { echo "Há mudanças sem commit. Faça commit antes de atualizar." >&2; exit 1; }
# O histórico do fork não contém o do original, então aplica-se a diferença entre as duas versões.
ref=refs/upstream
git fetch --quiet --no-tags --depth 1 "$upstream" "+refs/tags/@magnitudedev/cli@$atual:$ref/$atual" "+refs/tags/@magnitudedev/cli@$nova:$ref/$nova"
# README e fluxos do GitHub são do fork.
conflito=0
git diff --binary --full-index "$ref/$atual" "$ref/$nova" -- . ':!README.md' ':!.github' | git apply --3way --index || conflito=1
[ $conflito = 0 ] || { git status --short | grep -E '^(U|.U|AA|DD)' >&2 || true; echo "A diferença não foi aplicada por inteiro. Resolva os arquivos acima e siga do passo 3 do AGENTS.md." >&2; exit 1; }
bun install --frozen-lockfile
bun pt-br/traduzir.ts pendentes
echo "Traduza pt-br/pendentes.json, rode 'bun pt-br/traduzir.ts mesclar' e depois pt-br/compilar.sh"
