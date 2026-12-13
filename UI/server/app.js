// Manejo de requests de la UI: API sobre la BD en solo lectura y archivos de dist/. Sin dependencias.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listarAlarmas, listarEquipos, lecturasDeEquipo, parsearHoras } from './queries.js';

const aqui = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(aqui, '..', '..');
const DIST = resolve(aqui, '..', 'dist');
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

function json(res, codigo, cuerpo) {
  res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(cuerpo));
}

// Abre la BD por request: el Analizer puede crearla después de arrancar la UI.
function abrirBd(dbPath) {
  const ruta = dbPath ? resolve(RAIZ, dbPath) : null;
  if (!ruta || !existsSync(ruta)) return null;
  return new DatabaseSync(ruta, { readOnly: true });
}

function api(url, res, dbPath) {
  const ruta = url.pathname.replace(/\/+$/, '');
  const m = ruta.match(/^\/api\/equipos\/([^/]+)\/lecturas$/);
  if (ruta !== '/api/equipos' && ruta !== '/api/alarmas' && !m) {
    return json(res, 404, { error: 'Ruta no encontrada' });
  }
  const horas = parsearHoras(url.searchParams.get('horas'));
  if (m && horas === null) {
    return json(res, 400, { error: 'horas debe ser un número entre 1 y 24' });
  }
  let db;
  try {
    db = abrirBd(dbPath);
    if (!db) return json(res, 503, { error: 'Base de datos no disponible (revisa DB_PATH)' });
    if (ruta === '/api/equipos') return json(res, 200, listarEquipos(db));
    if (ruta === '/api/alarmas') return json(res, 200, listarAlarmas(db));
    const lecturas = lecturasDeEquipo(db, decodeURIComponent(m[1]), horas);
    if (!lecturas) return json(res, 404, { error: 'Equipo inexistente' });
    return json(res, 200, lecturas);
  } catch (e) {
    // Tablas aún sin crear (BD vacía) u otro error transitorio de lectura
    return json(res, 503, { error: `Base de datos no lista: ${e.message}` });
  } finally {
    db?.close();
  }
}

function estatico(url, res, dist) {
  let rel = normalize(decodeURIComponent(url.pathname)).replace(/^([\\/])+/, '');
  let archivo = join(dist, rel || 'index.html');
  if (!archivo.startsWith(dist) || !existsSync(archivo) || rel === '') {
    archivo = join(dist, 'index.html');
  }
  if (!existsSync(archivo)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('dist/ no existe: ejecuta npm run build');
  }
  res.writeHead(200, { 'Content-Type': TIPOS[extname(archivo)] || 'application/octet-stream' });
  res.end(readFileSync(archivo));
}

// `dbPath` relativo se resuelve desde la raíz del repo; se lee en cada request.
export function crearManejador({ dist = DIST, dbPath = () => process.env.DB_PATH } = {}) {
  return (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET') return json(res, 405, { error: 'Método no permitido' });
    if (url.pathname.startsWith('/api/')) return api(url, res, dbPath());
    return estatico(url, res, dist);
  };
}
