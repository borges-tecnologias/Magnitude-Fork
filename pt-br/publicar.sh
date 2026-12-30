#!/usr/bin/env bash
# Publica a versão atual em Releases: .deb assinado + código-fonte (o GitHub anexa o da tag sozinho).
set -euo pipefail
cd "$(dirname "$0")/.."
repo="borges-tecnologias/Magnitude-Fork"
versao="$(bun -p 'require("./packages/launcher/package.json").version')"
tag="v$versao"

[ -z "$(git status --porcelain)" ] || { echo "Há mudanças sem commit. Faça commit antes de publicar." >&2; exit 1; }
git fetch --quiet origin
git merge-base --is-ancestor HEAD origin/main || { echo "Envie o commit antes (git push): a Release leva o código-fonte dele." >&2; exit 1; }
! gh release view "$tag" -R "$repo" >/dev/null 2>&1 || { echo "A versão $tag já está publicada." >&2; exit 1; }
notas="$(awk -v v="## $versao " 'index($0,"## ")==1 {p=index($0,v)==1; next} p' CHANGELOG.md)"
[ -n "$notas" ] || { echo "Escreva a seção '## $versao — data' no CHANGELOG.md." >&2; exit 1; }

pt-br/compilar.sh
deb="$(ls pt-br/dist/magnitude-desktop_"$versao"-*_"$(dpkg --print-architecture)".deb)"
bun pt-br/assinar.ts "$deb"
# O gh envia os arquivos em rascunho e só depois publica: ninguém vê uma Release incompleta.
gh release create "$tag" "$deb" "$deb.assinatura.json" -R "$repo" --target "$(git rev-parse HEAD)" --title "Magnitude pt-BR $versao" --notes "$notas" --latest
no_github="$(gh api "repos/$repo/releases/latest" --jq '.assets[] | select(.name|endswith(".deb")) | .digest')"
[ "$no_github" = "sha256:$(sha256sum "$deb" | cut -d' ' -f1)" ] || { echo "ATENÇÃO: o SHA-256 no GitHub não bate com o do pacote local." >&2; exit 1; }
echo "Publicada: https://github.com/$repo/releases/tag/$tag"
