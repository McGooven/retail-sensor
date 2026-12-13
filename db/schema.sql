-- Contrato compartido Analizer <-> UI.
-- El Analizer escribe y aplica este archivo al iniciar; la UI abre la BD en solo lectura.
-- PRAGMA journal_mode=WAL lo aplica el código del Analizer (es una propiedad de la
-- conexión/archivo, no del esquema).

CREATE TABLE IF NOT EXISTS lecturas (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp     TEXT    NOT NULL,
  equipo_id     TEXT    NOT NULL,
  temperatura_c REAL,
  estado        TEXT    NOT NULL CHECK (estado IN ('on','off')),
  UNIQUE (equipo_id, timestamp)
);
CREATE INDEX IF NOT EXISTS ix_lecturas_equipo_ts ON lecturas (equipo_id, timestamp);

CREATE TABLE IF NOT EXISTS alarmas (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  equipo_id    TEXT    NOT NULL,
  tipo_alarma  TEXT    NOT NULL,
  inicio       TEXT    NOT NULL,
  fin          TEXT    NOT NULL,
  duracion_min REAL    NOT NULL,
  en_curso     INTEGER NOT NULL DEFAULT 0,
  detectada_en TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  UNIQUE (equipo_id, tipo_alarma, inicio)
);
