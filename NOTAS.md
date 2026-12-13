# Notas

## Decisiones y por qué

- **SQLite compartida en WAL:** Analizer y UI se desacoplan por `db/schema.sql`. El Analizer escribe y la UI abre en solo lectura, así que ve las alarmas mientras se procesan. Se descartó una API entre ambos.
- **Reglas como SQL + params en config:** una regla nueva es un `.sql` y una entrada en `config.json`; sin código ni nueva versión. Los umbrales viven en `params`. Se validan al cargar y corren en conexión de solo lectura con límite de tiempo.
- **Streaming por lectura con upsert:** cada lectura se guarda (idempotente), dispara solo las reglas de su equipo y hace upsert de alarmas con commit. Una alarma en curso crece sin duplicarse. Se descartó el procesamiento por lotes porque cortaba rachas en los bordes.
- **Ports & adapters:** el core no conoce `sqlite3` ni `csv`; fuentes, almacenamiento, evaluador y reporte son adaptadores. Cambiar CSV por stream no toca el core.
- **Svelte + Chart.js + `node:sqlite` sin dependencias:** servidor con `node:http` y base nativa de Node; lo mínimo para mantener la superficie de vulnerabilidades pequeña.
- **E2E con video narrado:** Playwright con subtítulos y cursor visible, para que el video sirva de evidencia sin explicación aparte.

## Stack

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


## Prompts usados (2)
El archivo "Prompt_base.md" fue el primer prompt que utilizé para iniciar la planificacion con el agente, lo segundo que puedo mostrar fue la decisión de no aceptar la sugerencia del agente y decidirse por la aproximación de añadir reglas mediante querys sql.

```
**************
*** Agente ***
**************

Dejé [PLAN.md](PLAN.md) como borrador con todas las definiciones. Solo queda abierta una, D1. Respondo tus dos preguntas y después resumo lo que decidí por defecto para que lo revises.

**¿Qué tan flexibles son las reglas declarativas?**
Cada regla en `config.json` tiene un `id`, un `type` (el detector en código) y sus parámetros. Con solo dos tipos genéricos, `sustained` y `gap`, la mayoría de las reglas que te podrían pedir en vivo se resuelven editando el JSON:
- **Equipo apagado más de 20 min:** `when: estado == "off"`.
- **Congelamiento:** temperatura < 0 °C por 15 min.
- **"Encendido pero no enfría":** `all: [estado == on, temperatura > 8]`.
- **Regla solo para algunos equipos:** campo `equipos`.

Una regla de otra naturaleza, como una subida brusca o un equipo que se prende y apaga seguido, se agrega como un archivo nuevo de detector con su test, sin tocar el motor. Con SQL en la config puedes expresar cualquier regla, pero cada una tendría que reescribir la lógica de "rachas" con funciones de ventana, y eso cuesta leerlo, testearlo y explicarlo en la entrevista.

**Sobre `batch_size` y el procesamiento en paralelo**
Tu objetivo de no detener el proceso e ir guardando alertas se mantiene, pero con streaming en lugar de lotes. Las dos alarmas dependen de lecturas consecutivas del mismo equipo, así que cortar en lotes de filas rompe las rachas en los bordes.
- Cada detector funciona como una máquina de estados por equipo.
- Cada alarma se guarda en SQLite apenas se cierra, en modo WAL, y la UI puede verla mientras el Analizer sigue corriendo.
- Si algún día hiciera falta paralelismo real, se divide por equipo, no por lotes.

**¿Vite tiene backend propio?**
No. Vite tiene un servidor de desarrollo, pero el build de producción son solo archivos estáticos. Por eso agregué un mini servidor Node sin dependencias (`node:http` + `node:sqlite`) que sirve el bundle y una API de 3 endpoints.

**Decisiones que tomé por defecto:**
- **Duración de la alarma sostenida:** va de la primera a la última lectura que cumple la condición. Con el CSV salen exactamente 2 alarmas: EQ_02 temperatura alta (14:20, 40 min) y EQ_04 sin reporte (09:00, 35 min). Esas dos quedan como test de referencia.
- **"Últimas 2 horas":** se cuentan desde la última lectura del equipo, no desde la hora actual, porque los datos son del 11 de diciembre.
- **Tests:** pytest y ruff para el Analizer; Vitest para la UI. Vite+ usa Vitest por debajo, así que se puede migrar después sin reescribir tests.
- **Hook de Stop:** corre los tests solo de los módulos que cambiaron. Si fallan, devuelve código 2 y el agente sigue corrigiendo. Se ignora cuando `stop_hook_active` está activo, para no entrar en un ciclo. También lo registré en **SubagentStop**, porque los sub-agentes no disparan Stop. Así el error lo corrige el propio sub-agente y el orquestador no carga esos logs.
- **Sub-agentes en paralelo:** el Analizer y la UI se trabajan en worktrees separados, y la tarea siguiente junta ambas ramas.

**Cosas que se te escapaban:**
- **`NOTAS.md` es obligatorio** según el enunciado: máximo una página, con 2 prompts reales y el tiempo que te tomó. Esas partes personales las tienes que escribir tú.
- **`.gitignore` excluye `docs/resources`**, así que el CSV y el SVG no llegarían al repo. Propongo copiar el CSV a `analizer/resources/` y dejar ignorado `ENUNCIADO.md`, que tiene datos del reclutador.
- **`.env.example` apunta a un puerto de Postgres;** lo cambio a `DB_PATH=data/retail.db`.
- **Claude Code busca las skills en `.claude/skills`, no en `.agents/skills`.** No lo he comprobado todavía; lo verifico en la primera tarea y, si no las lee, AGENTS.md las referencia por ruta.
- **Una skill `add-rule`** te serviría directamente en la prueba en vivo.
- **El plazo es mañana a las 22:00.** Por eso ordené las tareas así: primero lo que pide el enunciado, después los tests e2e con video y la documentación, y Wrappe al final como opcional.


***************
*** Usuario ***
***************

* no incluire el csv en el repositorio, porque quiero tratarlo como recurso externo que podría llegar de cualquier forma al aplicativo de produccion, por eso lo de los ports and adapters para el analizer...; de hecho podrías agregar un param al cli del analizer para que pida el tipo "input" (csv, servicio/streaming) y si es csv que pida la ruta, el tipo "servicio/streaming" es solo una idea pero si creo que el analizer debe abstraerse del input que le llega, o al menos su core que procesa los registros y aplica las reglas para dispararlas cuando se cumplen.
* el .env.example es tan solo un ejemplo dummy para declarar la intencion de cada variable de entorno, el valor real lo colocaré en el .env del proyecto y de hecho hay que ver que configuracion de claude se puede hacer para que ningun agente lea ese archivo (.env), antes de que prueben debes avisarme para hacer editar ese archivo y dejar el valor definitivo (que es basicamente la ruta que medices).
* prueba primero con las skills, yo tengo entendido que en las ultimas versiones si lee ambas carpetas, pero compruebalo haciendo un skill dummy.
* si, dejemos esa skill add-rule, pero igual tengo que entender bien como funcionará ese proceso.
* no menciones nada de plazos en el proyecto.
* acepto o de los hooks para tests.


por otro lado sigo sin entender la propuesta de las reglas declarativas, hazme un video explicando como funcionarian y como se agregaría una nueva regla de una naturaleza completamente diferente.


**************
*** Agente ***
**************

... Me explicó varias cosas e hizo el video.


***************
*** Usuario ***
***************

yo diría que mejor con la aproximacion de querys, son mucho mas flexibles, porque con lo que me muestras, si tendría que modificar un archivo de codigo, por mucho que no sea del "core" del analizer, es código del aplicativo, y por lo que dicen en la solicitud, yo entiendo que todo el aplicativo sería "el motor" por lo que no quieren que se tenga que generar otra version del aplicativo para poder añadir reglas. lo que si lo del batch si se puede quitar,  dejaremos un streaming como dices, solo que no lo entiendo muy bien, por eso necesito que me lo expliques al final.
```

## Lo más difícil

Lo mas dificil fue durante la planificacion inicial, ni siquiera con al conversación co nel agente, si no que mientras leía el requerimiento, porque no visualizaba muy bien como realizar la adición de reglas dinamicamente, y hasta ahora sigo pensando que una implementacion sin querys ni BD, sería demaciado complicado de implementar y muy poco flexible.

## Tiempo invertido

Realmente tardé 7 horas para refinarlo todo, sin embargo, el grueso ya estaba funcionando a las 5 horas. el desarrollo como tal solo fue 1h y el refinamiento 1h mas, lo que mas tiempo me tomo fue la planificación.