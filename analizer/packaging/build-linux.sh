#!/usr/bin/env bash
# Construye analizer/dist/analizer (ejecutable único Linux con wrappe). Ejecutar dentro de Linux/WSL.
# Requisitos: uv y wrappe (cargo install wrappe). Uso: bash analizer/packaging/build-linux.sh [3.13]
set -euo pipefail

PY_VERSION="${1:-3.13}"
ANALIZER="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO="$(dirname "$ANALIZER")"
DIST="$ANALIZER/dist"
WORK="$(mktemp -d)"
STAGE="$WORK/stage"
trap 'rm -rf "$WORK"' EXIT

for tool in uv wrappe; do command -v "$tool" >/dev/null || { echo "falta '$tool' en el PATH" >&2; exit 1; }; done
mkdir -p "$STAGE" "$DIST"

# 1. Python standalone gestionado por uv, copiado al staging.
UV_PYTHON_INSTALL_DIR="$WORK/uv-python" uv python install --no-bin "$PY_VERSION"
cp -rL "$(find "$WORK/uv-python" -maxdepth 1 -type d -name 'cpython-*' | head -n1)" "$STAGE/python"
find "$STAGE/python" -name EXTERNALLY-MANAGED -delete

# 2. Paquete + dependencias en el site-packages del Python embebido.
uv pip install --python "$STAGE/python/bin/python3" --no-cache "$ANALIZER"

# 3. Recursos que paths.py busca desde la raíz.
mkdir -p "$STAGE/db" "$STAGE/analizer"
cp "$REPO/db/schema.sql" "$STAGE/db/schema.sql"
cp -r "$ANALIZER/resources" "$STAGE/analizer/resources"

# 4. Empaquetado.
wrappe "$STAGE" python/bin/python3 "$DIST/analizer" --unpack-target local --unpack-directory analizer --versioning replace \
  --show-information none -- -c "import sys; from analizer.cli import main; sys.exit(main())"
echo "OK: $DIST/analizer ($(du -h "$DIST/analizer" | cut -f1))"
