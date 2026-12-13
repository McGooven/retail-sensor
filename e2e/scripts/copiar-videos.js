// Copia los videos de la última corrida a docs/evidencias/ con nombres descriptivos.
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const e2e = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const destino = resolve(e2e, '..', 'docs', 'evidencias');
const nombres = { 'estado-equipos': 'estado-equipos.webm', alarmas: 'alarmas.webm' };

mkdirSync(destino, { recursive: true });
const base = join(e2e, 'test-results');
for (const dir of readdirSync(base, { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const clave = Object.keys(nombres).find((k) => dir.name.startsWith(k));
  if (!clave) continue;
  copyFileSync(join(base, dir.name, 'video.webm'), join(destino, nombres[clave]));
  console.log(`copiado ${nombres[clave]}`);
}
