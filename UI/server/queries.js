// Consultas de la API. Funciones puras: reciben la conexión (DatabaseSync).

export function listarEquipos(db) {
  return db
    .prepare(
      `SELECT l.equipo_id, l.temperatura_c, l.estado, l.timestamp
       FROM lecturas l
       JOIN (SELECT equipo_id, MAX(timestamp) AS ts FROM lecturas GROUP BY equipo_id) u
         ON u.equipo_id = l.equipo_id AND u.ts = l.timestamp
       ORDER BY l.equipo_id`,
    )
    .all();
}

// Últimas `horas` horas hasta la última lectura del equipo (no la hora actual).
// Devuelve null si el equipo no existe.
export function lecturasDeEquipo(db, equipoId, horas = 2) {
  const ultima = db
    .prepare('SELECT MAX(timestamp) AS ts FROM lecturas WHERE equipo_id = ?')
    .get(equipoId);
  if (!ultima || !ultima.ts) return null;
  return db
    .prepare(
      `SELECT timestamp, temperatura_c, estado
       FROM lecturas
       WHERE equipo_id = ?1
         AND timestamp >= datetime(?2, '-' || ?3 || ' seconds')
         AND timestamp <= ?2
       ORDER BY timestamp`,
    )
    .all(equipoId, ultima.ts, Math.round(horas * 3600));
}

export function listarAlarmas(db) {
  return db
    .prepare(
      `SELECT id, equipo_id, tipo_alarma, inicio, fin, duracion_min, en_curso, detectada_en
       FROM alarmas ORDER BY inicio, id`,
    )
    .all();
}

// Valida el parámetro `horas`: número entre 1 y 24 (por defecto 2).
export function parsearHoras(valor) {
  if (valor === null || valor === undefined || valor === '') return 2;
  const n = Number(valor);
  return Number.isFinite(n) && n >= 1 && n <= 24 ? n : null;
}
