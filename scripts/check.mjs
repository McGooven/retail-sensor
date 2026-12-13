#!/usr/bin/env node
// Corre los tests de los módulos. Uso: node scripts/check.mjs [--changed]
// Si a un módulo le falta su manifiesto, se omite sin fallar.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const onlyChanged = process.argv.includes('--changed');

const modules = [
  {
    name: 'analizer',
    dir: 'analizer',
    manifest: 'pyproject.toml',
    // db/ afecta a ambos módulos (contrato compartido)
    prefixes: ['analizer/', 'db/'],
    commands: [['uv', 'run', 'ruff', 'check'], ['uv', 'run', 'pytest']],
  },
  {
    name: 'UI',
    dir: 'UI',
    manifest: 'package.json',
    prefixes: ['UI/', 'db/'],
    commands: [['npm', 'test']],
  },
];

function changedPaths() {
  const r = spawnSync('git', ['status', '--porcelain', '-uall'], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) return null; // sin git: se corre todo
  return r.stdout
    .split(/\r?\n/)
    .filter(Boolean)
    .flatMap((l) => l.slice(3).split(' -> '))
    .map((p) => p.replace(/^"|"$/g, '').replace(/\\/g, '/'));
}

const changed = onlyChanged ? changedPaths() : null;
const results = [];

for (const m of modules) {
  if (!existsSync(join(root, m.dir, m.manifest))) {
    results.push([m.name, 'omitido (sin ' + m.manifest + ')']);
    continue;
  }
  if (changed && !changed.some((p) => m.prefixes.some((x) => p.startsWith(x)))) {
    results.push([m.name, 'omitido (sin cambios)']);
    continue;
  }
  let ok = true;
  for (const cmd of m.commands) {
    console.log(`\n[${m.name}] $ ${cmd.join(' ')}`);
    const r = spawnSync(cmd.join(' '), { cwd: join(root, m.dir), stdio: 'inherit', shell: true });
    if (r.status !== 0) {
      ok = false;
      break;
    }
  }
  results.push([m.name, ok ? 'OK' : 'FALLÓ']);
}

console.log('\nResumen:');
for (const [n, s] of results) console.log(`  ${n}: ${s}`);
process.exit(results.some(([, s]) => s === 'FALLÓ') ? 1 : 0);
