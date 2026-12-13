"""Escritura de lecturas y alarmas; aplica db/schema.sql en modo WAL."""

import sqlite3
from pathlib import Path

from analizer.adapters.paths import read_schema
from analizer.application.ports import ACTUALIZADA, NUEVA
from analizer.domain.models import Alarm, AlarmCandidate, Reading


class SqliteStore:
    """Implementa ReadingStore y AlarmStore. Cada operación hace commit inmediato
    para que la UI y la conexión de solo lectura de las reglas vean los datos."""

    def __init__(self, db_path: str | Path):
        path = Path(db_path)
        path.parent.mkdir(parents=True, exist_ok=True)
        self.path = path
        self._con = sqlite3.connect(path)
        self._con.execute("PRAGMA journal_mode=WAL")
        self._con.execute("PRAGMA synchronous=NORMAL")
        self._con.executescript(read_schema())

    def close(self) -> None:
        self._con.close()

    def save(self, reading: Reading) -> bool:
        cur = self._con.execute(
            "INSERT OR IGNORE INTO lecturas (timestamp, equipo_id, temperatura_c, estado) "
            "VALUES (?, ?, ?, ?)",
            (reading.timestamp, reading.equipo_id, reading.temperatura_c, reading.estado),
        )
        self._con.commit()
        return cur.rowcount == 1

    def reset(self) -> None:
        """Reproducción completa: vacía alarmas y lecturas. Si solo se vaciaran las alarmas,
        reprocesar el mismo CSV sería todo duplicado y no se evaluaría ninguna regla."""
        self._con.execute("DELETE FROM alarmas")
        self._con.execute("DELETE FROM lecturas")
        self._con.commit()

    def upsert(self, c: AlarmCandidate, tipo_alarma: str) -> str | None:
        key = (c.equipo_id, tipo_alarma, c.inicio)
        row = self._con.execute(
            "SELECT fin, duracion_min, en_curso FROM alarmas "
            "WHERE equipo_id=? AND tipo_alarma=? AND inicio=?",
            key,
        ).fetchone()
        new = (c.fin, c.duracion_min, int(c.en_curso))
        if row is None:
            self._con.execute(
                "INSERT INTO alarmas (equipo_id, tipo_alarma, inicio, fin, duracion_min, en_curso) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                (*key, *new),
            )
            change = NUEVA
        elif tuple(row) != new:
            self._con.execute(
                "UPDATE alarmas SET fin=?, duracion_min=?, en_curso=? "
                "WHERE equipo_id=? AND tipo_alarma=? AND inicio=?",
                (*new, *key),
            )
            change = ACTUALIZADA
        else:
            return None
        self._con.commit()
        return change

    def all(self) -> list[Alarm]:
        rows = self._con.execute(
            "SELECT equipo_id, tipo_alarma, inicio, fin, duracion_min, en_curso "
            "FROM alarmas ORDER BY inicio, equipo_id, tipo_alarma"
        ).fetchall()
        return [Alarm(r[0], r[1], r[2], r[3], r[4], bool(r[5])) for r in rows]
