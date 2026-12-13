---
name: add-rule
description: Agrega una regla de alarma a retail-sensor solo con configuración y SQL, sin tocar código en src/ (borrador; se completa en T3).
---

# add-rule (borrador, se completa en T3)

1. Traducir el pedido a una condición sobre la tabla `lecturas`.
2. Mostrar al usuario la entrada de `config.json` y el `.sql` propuestos y esperar su conformidad.
3. Crear `analizer/resources/rules/<id>.sql` y la entrada en `analizer/resources/config.json`, sin modificar nada en `src/`; si parece necesario, detenerse y preguntar.
4. Agregar un fixture y un test (dispara / no dispara en el límite).
5. Ejecutar `uv run analizer --check-rules`, `node scripts/check.mjs` y el Analizer con `INPUT_PATH`; mostrar las alarmas nuevas.
