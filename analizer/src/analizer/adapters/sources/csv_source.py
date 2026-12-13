"""Fuente CSV: valida columnas y tipos y entrega las lecturas ordenadas por timestamp."""

import csv
from datetime import datetime
from pathlib import Path

from analizer.domain.errors import DataError
from analizer.domain.models import Reading

COLUMNS = ["timestamp", "equipo_id", "temperatura_c", "estado"]
ESTADOS = ("on", "off")


def _parse(row: dict[str, str], line: int) -> Reading:
    try:
        ts = datetime.fromisoformat(row["timestamp"].strip()).strftime("%Y-%m-%d %H:%M:%S")
    except ValueError:
        raise DataError(f"línea {line}: timestamp inválido '{row['timestamp']}'") from None
    equipo = row["equipo_id"].strip()
    if not equipo:
        raise DataError(f"línea {line}: equipo_id vacío")
    raw_temp = row["temperatura_c"].strip()
    try:
        temp = float(raw_temp) if raw_temp else None
    except ValueError:
        raise DataError(f"línea {line}: temperatura_c inválida '{raw_temp}'") from None
    estado = row["estado"].strip().lower()
    if estado not in ESTADOS:
        raise DataError(f"línea {line}: estado inválido '{row['estado']}' (on/off)")
    return Reading(ts, equipo, temp, estado)


class CsvSource:
    def __init__(self, path: str | Path):
        self._path = Path(path)

    def __iter__(self):
        return iter(self._load())

    def _load(self) -> list[Reading]:
        try:
            f = self._path.open(newline="", encoding="utf-8-sig")
        except OSError as e:
            raise DataError(f"no se pudo abrir {self._path}: {e.strerror}") from None
        with f:
            reader = csv.DictReader(f)
            if reader.fieldnames is None or [c.strip() for c in reader.fieldnames] != COLUMNS:
                raise DataError(f"línea 1: columnas esperadas {COLUMNS}, hay {reader.fieldnames}")
            readings = []
            for row in reader:
                if None in row or None in row.values():
                    raise DataError(f"línea {reader.line_num}: número de columnas incorrecto")
                readings.append(_parse(row, reader.line_num))
        return sorted(readings, key=lambda r: r.timestamp)  # estable
