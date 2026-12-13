# Desarrollo de aplicacion
en este .md iran las indicaciones iniciales que pensé para crear un plan que lleve a uno o multiples agentes a la construccion exitosa de este aplicativo para el requerimiento dado.

## Referencias
- **docs\resources\architecture.svg:** Este es un archivo con la arquitectura inicial planeada.
- **docs\resources\ENUNCIADO.md:** Este es  un archivo con el requerimiento inicial.
- **docs\resources\lecturas_24h.csv:** Este es el archivo de recursos externos necesarios (data) para el aplicativo final.

## Idea
En este mono repo multimodal, planeo crear el aplicativo solicitado utilizando una arquitectura ports and adapters super básica, tienes el archivo svg con la idea inicial, el detector de alarmas (script) lo haré como una app llamada Analizer y el dashboard web en el modulo llamado "UI", usaré una Base de datos que permita llevar un registro que compartan ambos modulos. 

quiero mantener un orden y separacion de responsabilidades adecuada, manteniendo cierta simpleza dado la naturaleza de la petición.

necesito que discutamos los siguientes puntos que yo veo pendientes de definir y que me digas si falta algo que se me escapa:
- modulos necesarios o a eliminar para mantener simpleza y archivos de codigo cortos.
- vitejs 8 para el UI, quiero empaquetar un js con toda la aplicacion preparada.
- chart.js para los graficos 
- libreria liviana para la tabla
- Svelte js
- funcionalidades del core de analizer y sus definiciones en el input port.
- Estructura dela BD y manager (pienso en SQLite3 o algo mas moderno pero local).

Una forma de abarcar la adicion dinamica de reglas que solicitaron es mediante el config.json que tengo en analizer, revisalo y dime que conjeturas a partir de eso.

la estructura inicial de la BD que tengo en mente es una tabla con las mismas columnas de los registros del csv y otra para las alertas, cada una con id autogenerado propio a parte del id del equipo.

Necesito que en **PLAN.md** dejemos al final, **cuando se terminen las definiciones**, la lista "TODO" de tareas a realizar por los subagente; El trabajo de desarrollo debe estar distribuido en un agente orquestador y varios sub-agentes desarrolladores, el orquestador solo puede dar las indicaciones de los agentes (indicar las tareas del plan que le corresponden) y ver la respuesta del sub-agente, no debe mantener en su contexto los logs de comandos ejecutados por los subagentes, a menos que necesite un debug, los sub-agentes deben ser sonnet 5.5 esfuerzo no mayor a medium; La tareas deben ser macro y que se puedan compilar y probar por su propia cuenta, habrá un proceso de validacion (o CI/CD) para cada commit con una herramienta de inspeccion interna que se encargará de ejecutar los test actuales de todos los modulos del proyecto y una inspeccion de codigo mas de vulnerabilidades por dependencias.

hay una carpeta e2e donde planeo dejar solo 2 test de integracion que simulen interaccionde un usuario, debe ser con playwright y le debes agregar el código necesario o libreria para que deje evidencias en video, en estos videos se debe mostrar el mouse por donde va y que cliquea, ademas de mensajes en una esquina del video explicando que sucede en cada paso.

Debes hacer un hook solo para este proyecto para el stage de stop, discutamos la necesidad y su utilidad.
CLAUDE.md debe ser solo una referencia a AGENTS.md
AGENTS.md debe mantenerse como una introduccion resumida a que es la aplicacion y a lo mucho decir que skills existen y cuando usarlas de manera resumida.
las skills irán en .agents/skills.
Debes documentar completamente lo que se haga al final, con code-memory-mcp para los agentes, archify para una comprensión mas humana de los flujos, componentes y funcionalidades; Y en el README.md de docs un indice acotado de la documentacion, solo si es necesario.


## Stack
### Analizer
- **uv:** manager de dependencias rapido con rust por detrás.
- **python:** lenguaje base de desarrollo de la app.
- **Wrappe:** como el compilador que permita utilizar el software en diversos sistemas operativos (windows, linux (con wsl) y mac; pruebas con mac quedan pendientes) sin instalar nada extra en el pc del usuario.

### UI
- **Vite 8:** framework de frontend empaquetador.
- **Node js:** entorno desktop para el backend con javascript.
- **Svelte: ** fremework frontend componentes.

### tests unitarios
- **vite +:** para test unitarios del frontend.
- **pendiente: ** para test unitarios del analizer.

### tests integracion
- **playwright:** para tests e2e con evidencias en video.
