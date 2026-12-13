// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crearFixture } from './fixture.js';
import { listarAlarmas, listarEquipos, lecturasDeEquipo, parsearHoras } from '../server/queries.js';

let dir, db;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'ui-fixture-'));
  db = new DatabaseSync(crearFixture(join(dir, 'f.db')), { readOnly: true });
});
afterAll(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('listarEquipos', () => {
  it('devuelve el último estado de cada uno de los 5 equipos', () => {
    const r = listarEquipos(db);
    expect(r.map((e) => e.equipo_id)).toEqual(['EQ_01', 'EQ_02', 'EQ_03', 'EQ_04', 'EQ_05']);
    expect(r.find((e) => e.equipo_id === 'EQ_02')).toMatchObject({
      temperatura_c: 9.5,
      timestamp: '2026-12-11 12:00:00',
    });
    expect(r.find((e) => e.equipo_id === 'EQ_03').estado).toBe('off');
  });
});

describe('lecturasDeEquipo', () => {
  it('toma 2 h hasta la última lectura del equipo, no hasta la hora actual', () => {
    const r = lecturasDeEquipo(db, 'EQ_01', 2);
    expect(r[0].timestamp).toBe('2026-12-11 10:00:00');
    expect(r.at(-1).timestamp).toBe('2026-12-11 12:00:00');
    expect(r).toHaveLength(13);
  });
  it('cada equipo usa su propia última lectura', () => {
    const r = lecturasDeEquipo(db, 'EQ_05', 2);
    expect(r.at(-1).timestamp).toBe('2026-12-11 09:50:00');
    expect(r[0].timestamp).toBe('2026-12-11 08:00:00');
  });
  it('respeta el parámetro horas', () => {
    expect(lecturasDeEquipo(db, 'EQ_01', 1)).toHaveLength(7);
  });
  it('devuelve null si el equipo no existe', () => {
    expect(lecturasDeEquipo(db, 'NO_EXISTE', 2)).toBeNull();
  });
});

describe('listarAlarmas', () => {
  it('ordena por inicio', () => {
    const r = listarAlarmas(db);
    expect(r.map((a) => a.tipo_alarma)).toEqual(['SIN_REPORTE', 'TEMP_ALTA_SOSTENIDA']);
  });
});

describe('parsearHoras', () => {
  it('usa 2 por defecto y valida el rango 1..24', () => {
    expect(parsearHoras(null)).toBe(2);
    expect(parsearHoras('6')).toBe(6);
    for (const mal of ['0', '25', 'abc', '-3']) expect(parsearHoras(mal)).toBeNull();
  });
});
