#!/usr/bin/env bash
# Construye UI/release/retail-ui (ejecutable único con wrappe) en Linux/WSL o macOS.
# Requisitos: Node >= 22.13, dependencias de UI instaladas (npm ci) y wrappe (cargo install wrappe).
# Uso: bash UI/packaging/build-unix.sh
set -euo pipefail

UI="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RELEASE="$UI/release"
WORK="$(mktemp -d)"
STAGE="$WORK/stage"
trap 'rm -rf "$WORK"' EXIT

for tool in node npm wrappe; do command -v "$tool" >/dev/null || { echo "falta '$tool' en el PATH" >&2; exit 1; }; done
NODE_BIN="$(node -p 'process.execPath')"
node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=13)?0:1)' \
  || { echo "se necesita Node >= 22.13 (hay $(node --version))" >&2; exit 1; }

# 1. Build del frontend (UI/dist).
(cd "$UI" && npm run build)

# 2. Staging: node + servidor + dist + entrada. package.json marca los .js como ESM.
mkdir -p "$STAGE" "$RELEASE"
cp -L "$NODE_BIN" "$STAGE/node"
cp -r "$UI/server" "$STAGE/server"
cp -r "$UI/dist" "$STAGE/dist"
cp "$UI/packaging/entrada.mjs" "$STAGE/entrada.mjs"
echo '{ "type": "module" }' > "$STAGE/package.json"

# 3. Empaquetado. La entrada se importa relativa al binario node (directorio desempaquetado);
#    los argumentos del usuario van tras "--".
IMPORTAR="import { pathToFileURL } from 'node:url'; await import(new URL('entrada.mjs', pathToFileURL(process.execPath)));"
wrappe "$STAGE" node "$RELEASE/retail-ui" --unpack-target local --unpack-directory retail-ui --versioning replace \
  --show-information none -- --disable-warning=ExperimentalWarning --input-type=module -e "$IMPORTAR" --
echo "OK: $RELEASE/retail-ui ($(du -h "$RELEASE/retail-ui" | cut -f1))"
