# retail-sensor

Monitoreo de equipos de refrigeración. Dos aplicaciones en un monorepo comparten una base SQLite.
La fuente de verdad del diseño y las tareas es `PLAN.md`.

## Módulos

- `analizer/`: CLI en Python (uv). Ingiere lecturas (CSV), evalúa reglas de alarma y las guarda.
- `UI/`: dashboard Svelte + servidor Node (`node:http` + `node:sqlite`, BD en solo lectura).
- `db/schema.sql`: contrato compartido Analizer <-> UI.
- `e2e/`: pruebas Playwright con video narrado.
- `scripts/check.mjs`: corre los tests de los módulos.

## Regla central

Agregar una regla de alarma NO requiere cambiar código: es una entrada en
`analizer/resources/config.json` más un `.sql` en `analizer/resources/rules/`.

## Comandos clave

- Tests de todo: `node scripts/check.mjs` (solo lo modificado: `--changed`).
- Analizer: `cd analizer && uv run analizer --input csv --path <csv>`; validar reglas: `uv run analizer --check-rules`.
- UI: `cd UI && npm test`; `npm run build && npm start`.
- Entorno: variables `DB_PATH`, `INPUT_PATH`, `PORT` en `.env` (ver `.env.example`).

## Reglas de trabajo

- Nunca leer ni editar `.env`.
- Commits Conventional Commits, varios por tarea, `git add` de archivos específicos.
- Todo el texto en español.

## Skills

- `run-app`: levantar Analizer y UI de punta a punta.
- `add-rule`: agregar una regla de alarma (config + SQL + test, sin tocar `src/`).
