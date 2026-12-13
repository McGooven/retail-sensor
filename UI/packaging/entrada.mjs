// Punto de entrada del ejecutable empaquetado (wrappe). No se usa en desarrollo (`npm start`).
// Acepta --db y --port, y resuelve DB_PATH relativo contra el directorio actual: dentro del
// ejecutable, la "raíz del repo" que usa app.js sería el directorio desempaquetado.
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

const AYUDA = `Uso: retail-ui [--db <ruta.db>] [--port <puerto>]

  --db    Base SQLite generada por el Analizer (o variable DB_PATH)
  --port  Puerto HTTP (o variable PORT; por defecto 3000)`;

let valores;
try {
  ({ values: valores } = parseArgs({
    options: {
      db: { type: 'string' },
      port: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  }));
} catch (e) {
  console.error(`${e.message}\n\n${AYUDA}`);
  process.exit(2);
}

if (valores.help) {
  console.log(AYUDA);
  process.exit(0);
}
if (valores.db) process.env.DB_PATH = valores.db;
if (valores.port) process.env.PORT = valores.port;
if (process.env.DB_PATH) process.env.DB_PATH = resolve(process.cwd(), process.env.DB_PATH);
if (!process.env.DB_PATH) console.warn('Aviso: sin --db ni DB_PATH, la API responderá 503.');

await import('./server/server.js');
