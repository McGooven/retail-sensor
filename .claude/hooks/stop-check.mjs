#!/usr/bin/env node
// Hook Stop/SubagentStop: corre scripts/check.mjs --changed.
// Si falla, vuelca las últimas ~30 líneas en stderr y sale con 2 para que el agente corrija.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8') || '{}');
} catch {
  // stdin vacío o inválido: se trata como {}
}
if (input.stop_hook_active === true) process.exit(0); // evita bucles

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const check = join(root, 'scripts', 'check.mjs');
const r = spawnSync(process.execPath, [check, '--changed'], { cwd: root, encoding: 'utf8' });

if (r.status === 0) process.exit(0);

const out = ((r.stdout || '') + (r.stderr || '')).split(/\r?\n/);
console.error(out.slice(-30).join('\n'));
process.exit(2);
