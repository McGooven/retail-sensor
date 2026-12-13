// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crearFixture } from './fixture.js';
import { crearManejador } from '../server/app.js';

let dir, base, servidor;
let dbPath = '';

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ui-servidor-'));
  const dist = join(dir, 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>UI</title>');
  writeFileSync(join(dist, 'assets', 'app.js'), 'console.log(1)');
  crearFixture(join(dir, 'f.db'));
  servidor = createServer(crearManejador({ dist, dbPath: () => dbPath }));
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
afterAll(async () => {
  await new Promise((ok) => servidor.close(ok));
  rmSync(dir, { recursive: true, force: true });
});

const pedir = (ruta, init) => fetch(base + ruta, init);

describe('API', () => {
  it('responde 503 mientras la BD no existe', async () => {
    dbPath = join(dir, 'no-existe.db');
    expect((await pedir('/api/equipos')).status).toBe(503);
  });

  it('lista equipos, alarmas y lecturas de la BD', async () => {
    dbPath = join(dir, 'f.db');
    const equipos = await (await pedir('/api/equipos')).json();
    expect(equipos).toHaveLength(5);
    const alarmas = await (await pedir('/api/alarmas/')).json();
    expect(alarmas.length).toBeGreaterThan(0);
    const r = await pedir('/api/equipos/EQ_01/lecturas?horas=2');
    expect(r.status).toBe(200);
    expect((await r.json()).at(-1).timestamp).toBe('2026-12-11 12:00:00');
  });

  it('valida equipo, horas, ruta y método', async () => {
    dbPath = join(dir, 'f.db');
    expect((await pedir('/api/equipos/EQ_99/lecturas')).status).toBe(404);
    expect((await pedir('/api/equipos/EQ_01/lecturas?horas=25')).status).toBe(400);
    expect((await pedir('/api/otra')).status).toBe(404);
    expect((await pedir('/api/equipos', { method: 'POST' })).status).toBe(405);
  });

  it('responde 503 si la BD existe pero no tiene tablas', async () => {
    dbPath = join(dir, 'vacia.db');
    writeFileSync(dbPath, '');
    expect((await pedir('/api/alarmas')).status).toBe(503);
  });
});

describe('archivos estáticos', () => {
  it('sirve index.html, assets con su tipo y vuelve a index ante rutas desconocidas', async () => {
    const index = await pedir('/');
    expect(index.headers.get('content-type')).toContain('text/html');
    const js = await pedir('/assets/app.js');
    expect(js.headers.get('content-type')).toContain('text/javascript');
    expect(await (await pedir('/no/existe')).text()).toContain('<title>UI</title>');
  });

  it('indica cómo construir cuando dist/ no existe', async () => {
    const s = createServer(crearManejador({ dist: join(dir, 'sin-dist') }));
    await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
    const r = await fetch(`http://127.0.0.1:${s.address().port}/`);
    await new Promise((ok) => s.close(ok));
    expect(r.status).toBe(404);
    expect(await r.text()).toContain('npm run build');
  });
});
