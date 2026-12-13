---
name: run-app
description: Levanta el Analizer y la UI de retail-sensor de punta a punta y verifica los endpoints y la vista.
---

# run-app

Requisito: `.env` en la raíz con `DB_PATH`, `INPUT_PATH` y `PORT` (ver `.env.example`). No leer ni mostrar `.env`: los programas lo cargan solos (Analizer con python-dotenv, UI con `--env-file-if-exists=../.env`).

1. **Analizer** (desde `analizer/`, usa `INPUT_PATH` y `DB_PATH` por defecto):
   `uv run analizer --input csv`
   Es una reproducción completa: vacía `alarmas` y vuelve a evaluar todo. Con los datos reales debe terminar con:
   ```
   EQ_04 | SIN_REPORTE | 2026-12-11 09:00:00 | 35
   EQ_02 | TEMP_ALTA_SOSTENIDA | 2026-12-11 14:20:00 | 40
   ```
   Usar `--verbose` para ver cada alarma nueva o actualizada mientras se procesa.
2. **UI** (desde `UI/`): `npm run build` y luego `npm start` (en segundo plano; imprime `UI en http://localhost:<PORT>`). El puerto es `PORT` (3000 por defecto). Para desarrollo con recarga: `npm run dev` (proxy `/api`).
3. **Verificar** (reemplazar el puerto si no es 3000):
   - `curl -s http://localhost:3000/api/equipos`: 5 equipos.
   - `curl -s "http://localhost:3000/api/equipos/EQ_02/lecturas?horas=2"`: termina en la última lectura de EQ_02 (no usa la hora actual).
   - `curl -s http://localhost:3000/api/alarmas`: 2 alarmas.
   - `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/equipos/NOPE/lecturas` da 404; `...EQ_02/lecturas?horas=99` da 400.
   - `curl -s http://localhost:3000/` devuelve el HTML con el bundle `/assets/index-*.js`.
   En Git Bash las rutas de curl que empiezan con `/` solas se convierten en rutas de Windows: usar siempre la URL completa.
4. **Detener** solo el servidor que se inició, por su PID (`netstat -ano | grep ":3000 " | grep LISTEN` y `taskkill //PID <pid> //F` en Windows). Nunca matar procesos ajenos.
