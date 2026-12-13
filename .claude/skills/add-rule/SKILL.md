---
name: add-rule
description: Agrega una regla de alarma a retail-sensor solo con configuración y SQL, sin tocar código en src/.
---

# add-rule

Una regla es configuración: una entrada en `analizer/resources/config.json` y una consulta en `analizer/resources/rules/<id>.sql`. Nunca se modifica `analizer/src/`; si parece necesario, detenerse y preguntar al usuario.

Contrato de la consulta (PLAN.md sección 3.1): una sola sentencia `SELECT`/`WITH`; parámetros `:equipo_id` y `:ts` (los pone el motor) más los de `params` (sin números mágicos en el SQL); columnas de salida `equipo_id, inicio, fin, duracion_min` y opcional `en_curso` (0/1). Tabla de entrada: `lecturas(timestamp, equipo_id, temperatura_c, estado)`, timestamps `YYYY-MM-DD HH:MM:SS`. Modelo de referencia: `rules/temp_alta_sostenida.sql` (rachas) y `rules/sin_reporte.sql` (huecos).

Pasos (comandos desde `analizer/` salvo indicación):

1. Traducir el pedido a una condición sobre `lecturas`.
2. Mostrar al usuario la entrada de `config.json` y el `.sql` propuestos y esperar su conformidad.
3. Crear `resources/rules/<id>.sql` y agregar la entrada (`id`, `enabled`, `description`, `params`, `query_file`) a `resources/config.json`.
4. Agregar un fixture y un test de límite en `tests/` (nuevo archivo `tests/test_rule_<id>.py`; se reutilizan `analyze`, `reading`, `ts`, `db` y `rules` de `tests/conftest.py`, como en `tests/test_rules_sql.py`): un caso que no dispara exactamente en el límite y otro que dispara apenas por encima.
5. Validar y probar:
   - `uv run analizer --check-rules` (valida contra una BD en memoria creada desde `db/schema.sql`; debe listar la regla nueva).
   - `node scripts/check.mjs` desde la raíz (ruff + pytest + vitest; debe salir con 0).
   - `uv run analizer --input csv` (usa `INPUT_PATH` y `DB_PATH` del `.env`; no leer `.env`) y mostrar al usuario las alarmas nuevas respecto de las dos esperadas (EQ_04 SIN_REPORTE y EQ_02 TEMP_ALTA_SOSTENIDA).
6. Commit `feat(analizer): regla <ID>` con los archivos específicos (config, `.sql`, test y fixture).
