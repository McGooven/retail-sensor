# retail-sensor

Monitoreo de equipos de refrigeración. Dos aplicaciones en un monorepo comparten una base SQLite:

- **Analizer** (Python, CLI): ingiere lecturas (`timestamp, equipo_id, temperatura_c, estado`), evalúa reglas de alarma definidas como configuración y registra las alarmas.
- **UI** (Svelte + servidor Node): dashboard con el último estado de cada equipo, el gráfico de temperatura de las últimas 2 horas y la lista de alarmas.

Agregar una regla nueva no requiere modificar código: es configuración (ver más abajo).

## Requisitos

- Python 3.13 y [uv](https://docs.astral.sh/uv/).
- Node.js 22.13 o superior (por `node:sqlite`) o 24 LTS.
- Solo para generar los ejecutables (opcional): [Rust](https://rustup.rs/) para instalar `wrappe` con `cargo install wrappe`.

## Instalación

```bash
cd analizer && uv sync        # dependencias del Analizer
cd ../UI && npm install       # dependencias de la UI
```

Copiar `.env.example` a `.env` y ajustar los valores (las rutas relativas son respecto de la raíz del repo):

| Variable | Uso |
|---|---|
| `DB_PATH` | archivo SQLite compartido |
| `INPUT_PATH` | CSV de lecturas (recurso externo, no versionado) |
| `PORT` | puerto de la UI (por defecto 3000) |

## Analizer

Desde `analizer/`:

```bash
uv run analizer --input csv --path <lecturas.csv>   # --path e --db toman INPUT_PATH / DB_PATH por defecto
uv run analizer --input csv --verbose               # imprime cada alarma nueva o actualizada al ocurrir
uv run analizer --input csv --out alarmas.txt       # además escribe el estado final en un archivo
uv run analizer --check-rules                       # solo valida las reglas
uv run analizer --input stream                      # no implementado: error explicativo
```

Otras opciones: `--config <config.json>` y `--db <archivo.db>`. `--input csv` es una reproducción completa: al iniciar vacía `alarmas`. Al terminar imprime las alarmas ordenadas por `inicio`.

Códigos de salida: `0` OK, `2` error de configuración o reglas, `3` error de datos de entrada.

## Ejecutables únicos (opcional)

Ambos módulos pueden empaquetarse con wrappe en un ejecutable por sistema operativo, sin instalar nada en el equipo destino (ni Python, ni uv, ni Node). wrappe no compila de forma cruzada: el binario de cada sistema se genera en ese sistema. Windows está verificado; Linux (o WSL) y macOS quedan pendientes de probar.

Desde un clon limpio, en la raíz del repo:

```bash
# 1. Requisitos: uv, Node >= 22.13 y Rust (https://rustup.rs/). Luego wrappe:
cargo install wrappe

# 2. Dependencias de la UI (el script de la UI corre `npm run build`)
cd UI && npm ci && cd ..

# 3a. Windows (PowerShell)
powershell -File analizer/packaging/build-windows.ps1   # -> analizer/dist/analizer.exe
powershell -File UI/packaging/build-windows.ps1         # -> UI/release/retail-ui.exe

# 3b. Linux, WSL o macOS
bash analizer/packaging/build-linux.sh                  # -> analizer/dist/analizer
bash UI/packaging/build-unix.sh                         # -> UI/release/retail-ui
```

Para usarlos basta con copiar los dos binarios al equipo destino:

```bash
analizer --input csv --path lecturas.csv --db alarmas.db
retail-ui --db alarmas.db --port 3000                   # http://localhost:3000
```

Detalles y verificación de cada uno: [analizer/packaging/README.md](analizer/packaging/README.md) y [UI/packaging/README.md](UI/packaging/README.md).

## UI

Desde `UI/`:

```bash
npm run build && npm start   # aplicación completa en http://localhost:$PORT
npm run dev                  # Vite con proxy /api al servidor (arrancarlo antes con npm start)
```

Endpoints: `GET /api/equipos`, `GET /api/equipos/:id/lecturas?horas=2`, `GET /api/alarmas`. El dashboard se refresca cada 10 s, por lo que se pueden ver las alarmas mientras el Analizer procesa (SQLite en modo WAL).

## Tests

```bash
node scripts/check.mjs            # ruff + pytest en analizer/ y vitest en UI/
node scripts/check.mjs --changed  # solo los módulos con cambios
```

E2E con Playwright (video narrado en `docs/evidencias/`; requiere `INPUT_PATH` con el CSV real):

```bash
cd e2e && npm install && npx playwright install chromium && npx playwright test
```

### Inspección con dev-inspector (CI interno)

dev-inspector es una herramienta externa al repo. Cada módulo trae su `dev-inspector.toml`, su `trivy.yaml` y su `sonar-project.properties`:

| Proyecto | Etapas | Política |
|---|---|---|
| `analizer` | ruff, pytest con cobertura (Cobertura XML) | cobertura de líneas ≥ 80 %, sin vulnerabilidades HIGH/CRITICAL |
| `UI` | vitest con cobertura (LCOV), build | cobertura de líneas ≥ 80 %, sin vulnerabilidades HIGH/CRITICAL |
| `e2e` | Playwright (JUnit) | exactamente 2 escenarios, sin vulnerabilidades HIGH/CRITICAL |

```bash
dev-inspector inspect --project analizer
dev-inspector inspect --project UI
dev-inspector inspect --project e2e
```

- `trivy` debe estar en el PATH (o declarar `executable` en `[trivy]`). Su caché queda en `.tools/` en la raíz del repo.
- Los reportes quedan en `<módulo>/reports/` (ignorado). Agrega `--headless` para la salida sin TUI.
- Sonar no corre por defecto. Con un SonarQube disponible, agrega `--sonar-config sonar-project.properties` y exporta `SONAR_HOST_URL` y `SONAR_TOKEN`.
- En Windows, los `dev-inspector.toml` de UI y e2e invocan `npm.cmd`/`npx.cmd`, porque el inspector no usa una shell implícita.
- Trivy no analiza las dependencias de desarrollo de `uv.lock` (solo admite dev-deps de npm, yarn y gradle).

## Agregar una regla

1. Crear `analizer/resources/rules/<id>.sql`: una sola sentencia `SELECT`/`WITH` con los parámetros `:equipo_id`, `:ts` y los de la regla; columnas `equipo_id, inicio, fin, duracion_min` (y opcional `en_curso`).
2. Agregar la entrada (`id`, `enabled`, `description`, `params`, `query_file`) a `analizer/resources/config.json`.
3. Validar con `uv run analizer --check-rules` y probar con `node scripts/check.mjs`.

No se toca `analizer/src/`. Con Claude Code, la skill `add-rule` automatiza el proceso (incluido un test de límite).

## Estructura

```
analizer/   Analizer (uv): domain, application (puertos), adapters, resources/ (reglas)
UI/         dashboard Svelte + server/ (node:http + node:sqlite)
db/         schema.sql, contrato compartido
e2e/        Playwright con video narrado
scripts/    check.mjs
docs/       índice, diagramas (archify) y evidencias
```

Más detalle en [docs/README.md](docs/README.md), [PLAN.md](PLAN.md) y [NOTAS.md](NOTAS.md).
