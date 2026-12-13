---
name: run-app
description: Levanta el Analizer y la UI de retail-sensor de punta a punta (borrador; se completa en T3).
---

# run-app (borrador, se completa en T3)

1. Verificar que `.env` existe con `DB_PATH`, `INPUT_PATH` y `PORT` (ver `.env.example`). No leer `.env`.
2. Ejecutar el Analizer: `cd analizer && uv run analizer --input csv --path <INPUT_PATH>`.
3. Construir y levantar la UI: `cd UI && npm run build && npm start` (carga `.env` con `node --env-file`).
4. Abrir `http://localhost:<PORT>` y comprobar equipos, gráfico y alarmas.
5. Detener solo los procesos iniciados por esta skill.
