#!/usr/bin/env bash
# Gera o .deb em português: copia os fontes, traduz a cópia e usa o empacotador do upstream.
set -euo pipefail
# O empacotador lê a saída em inglês de readelf e dpkg; em pt_BR ela vem traduzida e o build falha.
export LC_ALL=C.UTF-8 LANGUAGE=
raiz="$(cd "$(dirname "$0")/.." && pwd)"
copia="${HOME:?}/.cache/magnitude-pt-br/build"
saida="$raiz/pt-br/dist"
cd "$raiz"

bun pt-br/traduzir.ts verificar
bun test ./pt-br/traduzir.test.ts

mkdir -p "$copia" "$saida"
# A cópia é descartável; só node_modules é aproveitado entre builds.
find "${copia:?}" -mindepth 1 -maxdepth 1 ! -name node_modules -exec rm -rf {} +
git ls-files -z --cached --others --exclude-standard | tar --null -T - -cf - | tar -xf - -C "$copia"

bun pt-br/traduzir.ts aplicar "$copia"
cd "$copia"
bun install --frozen-lockfile
bun packages/version/scripts/generate-version.ts
# Etapas independentes em paralelo. O typecheck acusa tradução aplicada em valor interno.
bun run --cwd web typecheck > typecheck.log 2>&1 & tipos=$!
bunx tsc --noEmit -p desktop > typecheck-desktop.log 2>&1 & tipos_desktop=$!
bun run --cwd desktop build > desktop.log 2>&1 & desktop=$!
(cd packages/daemon-management && bunx vitest run src/application-update/github-update-source.test.ts) > atualizacao.log 2>&1 & atualizacao=$!
falhou=0
wait $tipos || { tail -40 typecheck.log; falhou=1; }
# O upstream não verifica o desktop, e um aviso do plugin Effect já dá código de saída 1: só erro de verdade conta.
wait $tipos_desktop || ! grep 'error TS' typecheck-desktop.log || falhou=1
wait $atualizacao || { tail -40 atualizacao.log; falhou=1; }
wait $desktop || { tail -40 desktop.log; falhou=1; }
[ $falhou = 0 ] || exit 1
# O empacotador não sobrescreve o registro de um build anterior da mesma versão.
rm -f "${saida:?}/desktop-linux-x64-gnu-deb.artifact.json" "${saida:?}/desktop-linux-arm64-gnu-deb.artifact.json"
bun pt-br/empacotar.ts "$saida"
ls -lh "$saida"/*.deb
