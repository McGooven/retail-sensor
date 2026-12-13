# Notas

## Decisiones y por qué

- **SQLite compartida en WAL:** Analizer y UI se desacoplan por `db/schema.sql`. El Analizer escribe y la UI abre en solo lectura, así que ve las alarmas mientras se procesan. Se descartó una API entre ambos: más piezas sin ganancia.
- **Reglas como SQL + params en config:** una regla nueva es un `.sql` y una entrada en `config.json`; sin código ni nueva versión. Los umbrales viven en `params` (sin números mágicos). Se validan al cargar y corren en conexión de solo lectura con límite de tiempo.
- **Streaming por lectura con upsert:** cada lectura se guarda (idempotente), dispara solo las reglas de su equipo y hace upsert de alarmas con commit. Una alarma en curso crece sin duplicarse. Se descartó el procesamiento por lotes porque cortaba rachas en los bordes.
- **Ports & adapters:** el core no conoce `sqlite3` ni `csv`; fuentes, almacenamiento, evaluador y reporte son adaptadores. Cambiar CSV por stream no toca el motor.
- **Svelte + Chart.js + `node:sqlite` sin dependencias:** servidor con `node:http` y base nativa de Node; lo mínimo para mantener la superficie de vulnerabilidades pequeña.
- **E2E con video narrado:** Playwright con subtítulos y cursor visible, para que el video sirva de evidencia sin explicación aparte.

## Prompts usados (2)

<!-- completar por el autor -->

## Lo más difícil

<!-- completar por el autor -->

## Tiempo invertido

<!-- completar por el autor -->
