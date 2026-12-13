# PLAN — retail-sensor

Monitoreo de equipos de refrigeración. Dos aplicaciones en un monorepo comparten una base SQLite:

- **Analizer** (Python, CLI): ingiere lecturas (`timestamp, equipo_id, temperatura_c, estado`) desde una fuente externa, evalúa reglas de alarma definidas en configuración y registra las alarmas.
- **UI** (Svelte + servidor Node): dashboard con el último estado de cada equipo, el gráfico de temperatura de las últimas 2 horas y la lista de alarmas.

Requisito central: **agregar una regla nueva no requiere modificar código ni publicar una versión nueva del aplicativo**. Las reglas son configuración.

---

## 1. Stack

| Componente | Tecnología | Versión |
|---|---|---|
| Analizer | Python | 3.13 |
| | uv (gestor de proyecto y dependencias) | 0.12.x |
| | sqlite3 (biblioteca estándar) | SQLite ≥ 3.38 (window functions) |
| | python-dotenv | 1.2.x |
| | pytest / ruff (dev) | 9.2.x / 0.17.x |
| | wrappe (empaquetado opcional en ejecutable único) | 1.0.x |
| UI | Node.js | 22 LTS ≥ 22.13 (por `node:sqlite`) o 24 LTS |
| | Vite | 8.4.x |
| | Svelte / @sveltejs/vite-plugin-svelte | 5.61.x / 7.3.x |
| | Chart.js | 4.6.x |
| | Vitest / @testing-library/svelte / jsdom (dev) | 5.1.x / 5.4.x / 31.x |
| | Servidor API | `node:http` + `node:sqlite` (sin dependencias) |
| E2E | @playwright/test (Chromium) | 1.66.x |
| Desarrollo asistido | Claude Code (agentes, hooks, skills) | — |

La inspección de CI (tests + vulnerabilidades de dependencias) la hace **dev-inspector**, una herramienta interna que corre fuera del repo. **No es dependencia** de ningún módulo ni hace falta para ejecutar el aplicativo. El repo solo expone los comandos estándar de cada módulo y los lockfiles (`uv.lock`, `package-lock.json`).

---

## 2. Estructura del monorepo

```
retail-sensor/
├─ analizer/                          # proyecto uv
│  ├─ pyproject.toml                  # script de consola `analizer`
│  ├─ uv.lock
│  ├─ resources/config.json           # reglas: id, params, query_file
│  ├─ resources/rules/*.sql           # una consulta por regla
│  ├─ src/analizer/
│  │  ├─ domain/models.py             # Reading, Rule, AlarmCandidate (dataclasses)
│  │  ├─ application/ports.py         # Protocols: input port + output ports
│  │  ├─ application/analyze.py       # motor: lectura → guardar → evaluar reglas → upsert alarmas
│  │  ├─ adapters/sources/csv_source.py
│  │  ├─ adapters/sources/stream_source.py   # stub (--input stream)
│  │  ├─ adapters/rules_loader.py     # lee config.json + .sql y valida
│  │  ├─ adapters/sqlite/store.py     # escritura de lecturas y alarmas; aplica db/schema.sql
│  │  ├─ adapters/sqlite/rule_runner.py      # ejecuta reglas en conexión de solo lectura
│  │  ├─ adapters/report.py           # consola / archivo
│  │  └─ cli.py
│  └─ tests/ (fixtures/ con CSV sintéticos)
├─ db/schema.sql                      # contrato compartido Analizer ↔ UI
├─ UI/
│  ├─ package.json  vite.config.js  index.html
│  ├─ server/server.js  server/queries.js
│  ├─ src/main.js  src/App.svelte
│  ├─ src/lib/{api.js, EquiposTable.svelte, TempChart.svelte, AlarmasList.svelte}
│  └─ tests/
├─ e2e/
│  ├─ package.json  playwright.config.js  global-setup.js
│  ├─ support/narrator.js
│  └─ tests/{estado-equipos,alarmas}.spec.js
├─ scripts/check.mjs                  # corre los tests de los módulos
├─ data/                              # BD local (ignorada)
├─ .claude/settings.json              # permisos y hooks
├─ .claude/hooks/stop-check.mjs
├─ .claude/agents/dev.md              # sub-agente desarrollador
├─ .claude/skills/{add-rule,run-app}/SKILL.md
├─ AGENTS.md  CLAUDE.md  NOTAS.md  README.md
└─ docs/README.md  docs/archify/  docs/evidencias/
```

El archivo de lecturas (CSV) es un **recurso externo**: no se versiona y se entrega a la CLI por ruta.

---

## 3. Analizer

### 3.1 Reglas como consultas SQL

`resources/config.json`:

```json
{
  "rules": [
    { "id": "TEMP_ALTA_SOSTENIDA", "enabled": true,
      "description": "Temperatura > 8 °C por más de 30 min continuos",
      "params": { "umbral": 8, "min_duracion_min": 30 },
      "query_file": "rules/temp_alta_sostenida.sql" },
    { "id": "SIN_REPORTE", "enabled": true,
      "description": "Más de 15 min entre dos lecturas consecutivas",
      "params": { "max_gap_min": 15 },
      "query_file": "rules/sin_reporte.sql" }
  ]
}
```

- La consulta va en `query_file` (relativo a `resources/`) o inline en `query`.
- Los valores numéricos viven en `params` y se pasan como parámetros con nombre. No hay números mágicos en el SQL ni en el código.

**Contrato de una consulta de regla:**

| | |
|---|---|
| Parámetros | `:equipo_id` y `:ts` (timestamp de la lectura recién llegada), que pone el motor, más los `params` de la regla |
| Columnas de salida obligatorias | `equipo_id, inicio, fin, duracion_min` |
| Columna opcional | `en_curso` (0/1, por defecto 0) |
| Forma | una sola sentencia `SELECT` o `WITH … SELECT` |

El motor agrega `tipo_alarma` = `id` de la regla y hace upsert en `alarmas` por `UNIQUE(equipo_id, tipo_alarma, inicio)`. Si la alarma ya existe, actualiza `fin`, `duracion_min` y `en_curso`.

**Consultas iniciales:**

```sql
-- rules/temp_alta_sostenida.sql : rachas consecutivas que cumplen la condición
WITH g AS (
  SELECT equipo_id, timestamp, temperatura_c > :umbral AS hit,
         SUM(NOT (temperatura_c > :umbral)) OVER (ORDER BY timestamp) AS grp
  FROM lecturas WHERE equipo_id = :equipo_id
)
SELECT equipo_id, MIN(timestamp) AS inicio, MAX(timestamp) AS fin,
       (strftime('%s', MAX(timestamp)) - strftime('%s', MIN(timestamp))) / 60.0 AS duracion_min
FROM g WHERE hit GROUP BY grp
HAVING duracion_min > :min_duracion_min;
```

```sql
-- rules/sin_reporte.sql : huecos entre lecturas consecutivas del mismo equipo
SELECT equipo_id, prev AS inicio, timestamp AS fin,
       (strftime('%s', timestamp) - strftime('%s', prev)) / 60.0 AS duracion_min
FROM (SELECT equipo_id, timestamp, LAG(timestamp) OVER (ORDER BY timestamp) AS prev
      FROM lecturas WHERE equipo_id = :equipo_id)
WHERE duracion_min > :max_gap_min;
```

Semántica resultante:

- **Temperatura sostenida:** `inicio` es la primera lectura de la racha y `duracion_min` va de la primera a la última lectura que cumplen la condición. La comparación es estricta.
- **Sin reporte:** `inicio` es la lectura previa al hueco y `duracion_min` es el tamaño del hueco.
- Los timestamps no tienen zona horaria y se guardan como `YYYY-MM-DD HH:MM:SS`.

**Validación al cargar** (si algo falla, la CLI termina con un error que nombra el `id` de la regla y no procesa datos):

- JSON bien formado; `id` único; el `.sql` existe.
- Una sola sentencia, que empieza con `SELECT` o `WITH`.
- La consulta prepara sin errores (`EXPLAIN`), tiene todos sus parámetros y devuelve las columnas obligatorias.

**Ejecución segura:**

- Las reglas corren en una conexión SQLite de **solo lectura** (`file:<db>?mode=ro`).
- Cada consulta tiene un límite de tiempo, aplicado con el progress handler de sqlite3.

### 3.2 Procesamiento en streaming

Por cada lectura que entrega la fuente, en orden de llegada:

1. Se guarda en `lecturas`. Es idempotente por `UNIQUE(equipo_id, timestamp)`; una lectura duplicada se ignora y no dispara la evaluación.
2. Se ejecutan las reglas activas solo para el equipo de esa lectura.
3. Cada fila devuelta se hace upsert en `alarmas`, con commit inmediato.

- Las alarmas aparecen y se actualizan mientras se procesa. SQLite corre en modo WAL, así que la UI puede leer al mismo tiempo.
- La fuente debe entregar las lecturas de cada equipo en orden cronológico; `csv_source` ordena por timestamp.
- `--input csv` es una reproducción completa: al iniciar vacía `alarmas`.
- Al terminar la fuente se imprime el estado final de `alarmas`, ordenado por `inicio`:

```
equipo_id | tipo_alarma | inicio | duracion_min
```

- `--verbose` imprime además cada alarma nueva o actualizada en el momento en que ocurre.
- Una regla con historiales largos puede acotar su ventana con `:ts`.

### 3.3 Puertos y adaptadores

- **Input port** `AnalyzeReadings.run(source, rules) -> Summary`.
- **Output ports:**
  - `ReadingSource`: iterable de `Reading`.
  - `ReadingStore.save(reading) -> bool`: devuelve `True` si la lectura es nueva.
  - `RuleEvaluator.evaluate(rule, equipo_id, ts) -> list[AlarmCandidate]`.
  - `AlarmStore.reset()`, `AlarmStore.upsert(candidate, tipo_alarma)`, `AlarmStore.all()`.
  - `Reporter.event(...)` y `Reporter.final(...)`.
- El core (`application/`, `domain/`) no importa `sqlite3`, ni `csv`, ni lee archivos.
- **Adaptadores de entrada:**
  - `csv_source`: valida columnas y tipos, y falla con número de línea si una fila es inválida.
  - `stream_source`: stub que termina con el mensaje "no implementado".

### 3.4 CLI

```
uv run analizer --input csv --path <ruta.csv> [--config resources/config.json] [--db <ruta.db>] [--out <archivo>] [--verbose]
uv run analizer --input stream            # no implementado: error explicativo
uv run analizer --check-rules [--config …] [--db …]   # solo valida reglas
```

Valores por defecto de `--path` y `--db`: `INPUT_PATH` y `DB_PATH` (cargados desde `.env` en la raíz del repo).

Códigos de salida: `0` OK, `2` error de configuración o reglas, `3` error de datos de entrada.

### 3.5 Tests

pytest + ruff. Casos mínimos:

- Cada `.sql` incluido sobre fixtures sintéticos, con casos límite: racha de exactamente 30 min (no dispara) y de 35 (dispara); hueco de exactamente 15 (no dispara) y de 20 (dispara).
- Validación de reglas: dos sentencias, `INSERT`/`DELETE`, columnas faltantes, parámetro faltante, archivo inexistente.
- Streaming: una alarma existe en la BD antes de que la fuente termine, y una alarma creciente se actualiza sin duplicarse.
- CLI: salida y códigos de retorno; `--check-rules`.
- Test opcional con datos reales (se salta si `INPUT_PATH` no está definido). Resultado esperado:

```
EQ_04 | SIN_REPORTE | 2026-12-11 09:00:00 | 35
EQ_02 | TEMP_ALTA_SOSTENIDA | 2026-12-11 14:20:00 | 40
```

### 3.6 Empaquetado (opcional)

`wrappe` empaqueta un Python standalone + el entorno del proyecto en un ejecutable único por sistema operativo (Windows; Linux vía WSL). El flujo de referencia es siempre `uv run analizer`.

La UI se empaqueta igual: el binario de Node + `server/` + `dist/` en `retail-ui` (Windows verificado; Linux y macOS pendientes de probar). Ver `UI/packaging/README.md`.

---

## 4. Base de datos — `db/schema.sql`

El Analizer es dueño de la escritura y aplica el schema al iniciar (`CREATE … IF NOT EXISTS`, `PRAGMA journal_mode=WAL`). La UI abre la BD en solo lectura.

```sql
CREATE TABLE IF NOT EXISTS lecturas (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp     TEXT    NOT NULL,
  equipo_id     TEXT    NOT NULL,
  temperatura_c REAL,
  estado        TEXT    NOT NULL CHECK (estado IN ('on','off')),
  UNIQUE (equipo_id, timestamp)
);
CREATE INDEX IF NOT EXISTS ix_lecturas_equipo_ts ON lecturas (equipo_id, timestamp);

CREATE TABLE IF NOT EXISTS alarmas (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  equipo_id    TEXT    NOT NULL,
  tipo_alarma  TEXT    NOT NULL,
  inicio       TEXT    NOT NULL,
  fin          TEXT    NOT NULL,
  duracion_min REAL    NOT NULL,
  en_curso     INTEGER NOT NULL DEFAULT 0,
  detectada_en TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  UNIQUE (equipo_id, tipo_alarma, inicio)
);
```

### Variables de entorno

`.env.example` declara las variables con valores de ejemplo; los valores reales van en `.env` (no versionado).

| Variable | Uso |
|---|---|
| `DB_PATH` | archivo SQLite compartido |
| `INPUT_PATH` | ruta del CSV de lecturas |
| `PORT` | puerto del servidor de la UI (por defecto 3000) |

Los agentes no leen ni editan `.env`: `.claude/settings.json` define reglas `deny` para `Read`/`Edit` sobre `.env` y para comandos de shell que lo muestren. Los programas lo cargan en ejecución (python-dotenv, `node --env-file`).

---

## 5. UI

Vite empaqueta el frontend en `dist/` (un bundle JS + CSS). El servidor `server/server.js` sirve `dist/` y la API, abre `DB_PATH` en solo lectura y no tiene dependencias.

- `npm run dev`: Vite con proxy `/api` hacia el servidor.
- `npm run build && npm start`: aplicación completa en `http://localhost:$PORT`.

| Endpoint | Respuesta |
|---|---|
| `GET /api/equipos` | último estado por equipo: `equipo_id, temperatura_c, estado, timestamp` |
| `GET /api/equipos/:id/lecturas?horas=2` | lecturas de las últimas N horas hasta la **última lectura de ese equipo** (los datos son históricos; no se usa la hora actual) |
| `GET /api/alarmas` | alarmas ordenadas por `inicio` |

Errores: `404` si el equipo no existe; `400` si `horas` no es un número entre 1 y 24.

Componentes:

- `EquiposTable`: tabla Svelte nativa con orden por columna y badge on/off; al hacer clic en una fila se selecciona el equipo.
- `TempChart`: Chart.js de línea, etiquetas HH:mm; selector de equipo encima.
- `AlarmasList`: al hacer clic en una alarma se selecciona su equipo en el gráfico.
- La UI refresca los datos cada 10 s para mostrar las alarmas que el Analizer va registrando.

Tests (Vitest): componentes con @testing-library/svelte, y `queries.js` contra una BD de fixture creada desde `db/schema.sql`.

---

## 6. E2E — Playwright con video narrado

- `use: { video: 'on', viewport: 1280×720 }`, `launchOptions.slowMo` ≈ 150 ms.
- `global-setup.js`: ejecuta el Analizer con el CSV de `INPUT_PATH` sobre `e2e/.tmp/e2e.db`. `webServer`: build + `npm start` de la UI con `DB_PATH` apuntando a esa BD.
- `support/narrator.js`, inyectado con `page.addInitScript`:
  - dibuja un cursor que sigue `mousemove` y muestra un pulso en cada clic;
  - muestra una caja de subtítulos en la esquina inferior derecha;
  - expone `narrate(page, texto)` y `clickVisible(page, locator)`: mueve el mouse en varios pasos hasta el centro del elemento, hace una pausa y luego clic.
- Tests:
  1. **Estado de equipos:** la tabla muestra los 5 equipos; al elegir EQ_02, el gráfico muestra 2 h hasta su última lectura.
  2. **Alarmas:** se listan EQ_02 TEMP_ALTA_SOSTENIDA (14:20, 40 min) y EQ_04 SIN_REPORTE (09:00, 35 min); al hacer clic en una, el gráfico cambia de equipo.
- Los videos se copian a `docs/evidencias/`.

---

## 7. Calidad

- `scripts/check.mjs [--changed]` corre `uv run ruff check` + `uv run pytest` en `analizer/` y `npm test` en `UI/`. Con `--changed`, solo los módulos con cambios según `git status --porcelain`. Imprime un resumen y sale con código ≠ 0 si algo falla.
- **dev-inspector** (CI interno, externo al repo) ejecuta en cada commit los tests de todos los módulos, incluido e2e, y el análisis de vulnerabilidades de dependencias.

**Hook de fin de turno** (`.claude/hooks/stop-check.mjs`, registrado en `Stop` y `SubagentStop`):

- Lee el JSON de stdin; si `stop_hook_active` es `true`, sale con `0` para evitar bucles.
- Ejecuta `node scripts/check.mjs --changed`. Si no hay cambios, termina al instante.
- Si falla, escribe las últimas ~30 líneas en stderr y sale con `2`, y el agente continúa para corregir.
- No ejecuta e2e.

---

## 8. Agentes, commits, skills y archivos guía

- **Orquestador:** asigna las tareas del TODO a sub-agentes indicando el id de la tarea. Lee solo el reporte final de cada uno y no revisa sus logs salvo para depurar.
- **Sub-agente desarrollador** (`.claude/agents/dev.md`):
  - `model: sonnet`, `effort: medium`.
  - Lee PLAN.md y ejecuta solo la tarea asignada.
  - Reporte final de ≤ 10 líneas: tarea, tests, commits (hash + título), desvíos del plan, bloqueos.
- **Tareas paralelas:** corren en worktrees separados; la tarea de integración las fusiona.

**Commits:**

- Cada tarea produce **varios commits**, uno por unidad coherente que compila y pasa sus tests (p. ej. schema, adaptador CSV, motor, CLI). No se hace un único commit por tarea.
- Formato Conventional Commits con alcance por módulo: `feat(analizer): …`, `test(ui): …`, `chore(repo): …`, `docs: …`.
- El cuerpo explica el **qué y el porqué** (decisión tomada, alternativa descartada si aplica) y referencia la tarea (`Tarea: T1`).
- Se agrega con `git add` solo los archivos de ese commit; nunca `git add -A`.
- Cada commit lleva el trailer del modelo del sub-agente que lo escribió, por ejemplo:

```
feat(analizer): evaluar reglas SQL en streaming por lectura

Cada lectura se guarda y dispara las reglas solo de su equipo; las
alarmas se hacen upsert para que una alarma en curso crezca sin
duplicarse. Reemplaza el procesamiento por lotes, que cortaba rachas
en los bordes.

Tarea: T1
Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
```

**Skills** (`.claude/skills/`):

- `run-app`: levantar el Analizer y la UI de punta a punta.
- `add-rule`: agregar una regla.
  1. Traduce el pedido a una condición sobre `lecturas`.
  2. Muestra al usuario la entrada de `config.json` y el `.sql` propuestos.
  3. Crea `resources/rules/<id>.sql` y la entrada en `config.json`, sin modificar nada en `src/`; si cree necesario hacerlo, se detiene y pregunta.
  4. Agrega un fixture y un test (dispara / no dispara en el límite).
  5. Corre `analizer --check-rules`, `scripts/check.mjs` y el Analizer con `INPUT_PATH`, y muestra las alarmas nuevas.

**Archivos guía:**

- `CLAUDE.md`: contiene solo `@AGENTS.md`.
- `AGENTS.md` (≤ 40 líneas): qué es la app, módulos, comandos clave, y cuándo usar cada skill.

---

## 9. Documentación

- `NOTAS.md` (máx. 1 página): decisiones y por qué, 2 prompts reales usados con el asistente de IA, lo más difícil y el tiempo invertido. Las secciones personales las completa el autor.
- `README.md` (raíz): requisitos, instalación y ejecución.
- `docs/README.md`: índice corto de la documentación.
- `docs/archify/`: diagramas de arquitectura (ports & adapters), flujo de evaluación en streaming y ERD.
- `docs/evidencias/`: videos e2e.
- codebase-memory-mcp: indexar el repo al final y registrar como ADR las decisiones de las secciones 3–5.

---

## 10. TODO

Cada tarea se compila y se prueba por sí sola y termina en uno o más commits (sección 8).

### T0 — Base del monorepo
- **Archivos de raíz:**
  - `.gitignore`: `.env`, `data/`, `node_modules/`, `.venv/`, `dist/`, `e2e/.tmp/`, `test-results/`, `playwright-report/`, `docs/resources/`.
  - `.env.example` con `DB_PATH`, `INPUT_PATH`, `PORT`.
  - `db/schema.sql`.
- **Calidad:** `scripts/check.mjs`; si a un módulo le falta su manifiesto, lo omite sin fallar.
- **Claude Code:**
  - `.claude/settings.json`: conservar las reglas `deny` existentes y agregar los hooks `Stop`/`SubagentStop`.
  - `.claude/hooks/stop-check.mjs`.
  - `.claude/agents/dev.md`.
  - `.claude/skills/run-app` y `.claude/skills/add-rule`: borradores, que se completan en T3.
- **Archivos guía:** `AGENTS.md`, `CLAUDE.md`.
- **Aceptación:** `node scripts/check.mjs` sale con 0. El hook sale con 0 ante `{"stop_hook_active":true}` y ante un árbol sin cambios.

### T1 — Analizer (worktree, en paralelo con T2)
- Implementar la sección 3 completa, excepto 3.6.
- **Aceptación:**
  - `uv run ruff check` y `uv run pytest` en verde.
  - `uv run analizer --check-rules` OK.
  - La CLI procesa un fixture sintético y produce la salida esperada.

### T2 — UI (worktree, en paralelo con T1)
- Implementar la sección 5 completa, usando una BD de fixture generada desde `db/schema.sql`.
- **Aceptación:**
  - `npm test` y `npm run build` en verde.
  - `npm start` responde los 3 endpoints sobre la BD de fixture.

### T3 — Integración
- Fusionar las ramas de T1 y T2.
- **Checkpoint:** el orquestador se detiene y pide al usuario completar `.env` (`DB_PATH`, `INPUT_PATH`, `PORT`).
- Ejecutar el Analizer con el CSV real y verificar el resultado esperado de la sección 3.5.
- Levantar la UI y verificar a mano los 3 endpoints y que la vista cargue.
- Completar las skills `run-app` y `add-rule`.
- **Aceptación:** `node scripts/check.mjs` en verde y el resultado esperado confirmado.

### T4 — E2E con video
- Implementar la sección 6.
- **Aceptación:**
  - `npx playwright test` en verde.
  - Hay 2 videos en `docs/evidencias/` con cursor visible y subtítulos.

### T5 — Documentación
- Implementar la sección 9: README, `docs/README.md`, diagramas archify, esqueleto de `NOTAS.md`, índice de codebase-memory y ADRs.
- **Aceptación:** los enlaces de `docs/README.md` resuelven; `NOTAS.md` cabe en 1 página.

### T6 — Ejecutable con wrappe (opcional)
- Implementar la sección 3.6 para Windows y documentar cómo hacerlo para Linux (WSL).
- **Aceptación:** el ejecutable corre `--check-rules` y procesa el CSV en una máquina sin Python ni uv.
