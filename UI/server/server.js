// Punto de entrada de la UI: escucha en PORT (por defecto 3000). La lógica está en app.js.
import { createServer } from 'node:http';
import { crearManejador } from './app.js';

const puerto = Number(process.env.PORT) || 3000;
createServer(crearManejador()).listen(puerto, () => console.log(`UI en http://localhost:${puerto}`));
