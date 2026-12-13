// BD de fixture sintética creada desde db/schema.sql (compartida por tests y verificación manual).
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const schema = fileURLToPath(new URL('../../db/schema.sql', import.meta.url));

function ts(base, minutos) {
  const d = new Date(base.getTime() + minutos * 60000);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:00`;
}

export function crearFixture(ruta) {
  const db = new DatabaseSync(ruta);
  db.exec(readFileSync(schema, 'utf8'));
  const ins = db.prepare(
    'INSERT INTO lecturas (timestamp, equipo_id, temperatura_c, estado) VALUES (?, ?, ?, ?)',
  );
  const base = new Date(Date.UTC(2026, 11, 11, 8, 0, 0));
  // 5 equipos, lecturas cada 10 min durante 4 h; EQ_05 termina antes que el resto
  for (let i = 1; i <= 5; i++) {
    const id = `EQ_0${i}`;
    const n = i === 5 ? 12 : 25;
    for (let k = 0; k < n; k++) {
      const t = i === 2 && k > 20 ? 9.5 : 3 + i * 0.5 + (k % 3) * 0.2;
      ins.run(ts(base, k * 10), id, t, i === 3 && k === n - 1 ? 'off' : 'on');
    }
  }
  const alarma = db.prepare(
    'INSERT INTO alarmas (equipo_id, tipo_alarma, inicio, fin, duracion_min, en_curso) VALUES (?,?,?,?,?,?)',
  );
  alarma.run('EQ_04', 'SIN_REPORTE', '2026-12-11 09:00:00', '2026-12-11 09:35:00', 35, 0);
  alarma.run('EQ_02', 'TEMP_ALTA_SOSTENIDA', '2026-12-11 11:20:00', '2026-12-11 12:00:00', 40, 1);
  db.close();
  return ruta;
}

// Uso por línea de comandos: node tests/fixture.js <ruta.db>
if (process.argv[1] && process.argv[1].endsWith('fixture.js') && process.argv[2]) {
  crearFixture(process.argv[2]);
}
