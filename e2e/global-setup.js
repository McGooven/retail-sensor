// Corre el Analizer con el CSV real sobre una BD propia del e2e (e2e/.tmp/e2e.db).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const dbE2e = resolve(raiz, 'e2e', '.tmp', 'e2e.db');

// Carga INPUT_PATH desde .env (si existe) sin sobrescribir el entorno actual
function inputPath() {
  const env = resolve(raiz, '.env');
  if (existsSync(env)) process.loadEnvFile(env);
  return resolve(raiz, process.env.INPUT_PATH ?? 'docs/resources/lecturas_24h.csv');
}

export default async function globalSetup() {
  const csv = inputPath();
  if (!existsSync(csv)) throw new Error(`No existe el CSV de lecturas: ${csv}`);
  mkdirSync(dirname(dbE2e), { recursive: true });
  // BD limpia en cada corrida para que el resultado sea determinista
  for (const sufijo of ['', '-wal', '-shm']) rmSync(dbE2e + sufijo, { force: true });
  const r = spawnSync('uv', ['run', 'analizer', '--input', 'csv', '--path', csv, '--db', dbE2e], {
    cwd: resolve(raiz, 'analizer'),
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (r.status !== 0) throw new Error(`El Analizer falló (código ${r.status})`);
}
