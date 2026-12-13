// Cliente de la API. Los timestamps son 'YYYY-MM-DD HH:MM:SS' sin zona horaria.
async function pedir(ruta) {
  const r = await fetch(ruta);
  if (!r.ok) throw new Error(`${ruta}: HTTP ${r.status}`);
  return r.json();
}

export const getEquipos = () => pedir('/api/equipos');
export const getAlarmas = () => pedir('/api/alarmas');
export const getLecturas = (id, horas = 2) =>
  pedir(`/api/equipos/${encodeURIComponent(id)}/lecturas?horas=${horas}`);

const p2 = (n) => String(n).padStart(2, '0');

// Ventana mostrada: desde = última lectura - horas. Se calcula en UTC solo para
// restar sin efectos de zona horaria local.
export function rango(lecturas, horas = 2) {
  if (!lecturas.length) return { desde: '', hasta: '' };
  const hasta = lecturas[lecturas.length - 1].timestamp;
  const d = new Date(hasta.replace(' ', 'T') + 'Z');
  d.setUTCHours(d.getUTCHours() - horas);
  const desde = `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`;
  return { desde, hasta };
}

export const horaMinuto = (ts) => ts.slice(11, 16);
