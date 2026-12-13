"""Ejecuta reglas en una conexión de solo lectura con límite de tiempo."""

import sqlite3
import time
from pathlib import Path

from analizer.domain.errors import RuleError
from analizer.domain.models import AlarmCandidate, Rule

REQUIRED = ("equipo_id", "inicio", "fin", "duracion_min")
PROGRESS_OPS = 1000  # instrucciones de la VM entre chequeos del reloj


def rows_to_candidates(rule_id: str, cur: sqlite3.Cursor) -> list[AlarmCandidate]:
    cols = [d[0] for d in cur.description]
    missing = [c for c in REQUIRED if c not in cols]
    if missing:
        raise RuleError(rule_id, f"faltan columnas de salida: {', '.join(missing)}")
    out = []
    for row in cur.fetchall():
        r = dict(zip(cols, row, strict=True))
        out.append(
            AlarmCandidate(
                str(r["equipo_id"]), str(r["inicio"]), str(r["fin"]),
                float(r["duracion_min"]), bool(r.get("en_curso") or 0),
            )
        )
    return out


class SqliteRuleRunner:
    def __init__(self, db_path: str | Path, timeout_s: float = 5.0):
        uri = Path(db_path).resolve().as_uri() + "?mode=ro"
        self._con = sqlite3.connect(uri, uri=True)
        self._timeout_s = timeout_s
        self._deadline = 0.0
        self._con.set_progress_handler(self._expired, PROGRESS_OPS)

    def _expired(self) -> int:
        return 1 if time.monotonic() > self._deadline else 0

    def close(self) -> None:
        self._con.close()

    def evaluate(self, rule: Rule, equipo_id: str, ts: str) -> list[AlarmCandidate]:
        params = {**rule.params, "equipo_id": equipo_id, "ts": ts}
        self._deadline = time.monotonic() + self._timeout_s
        try:
            return rows_to_candidates(rule.id, self._con.execute(rule.query, params))
        except sqlite3.OperationalError as e:
            if "interrupted" in str(e):
                raise RuleError(rule.id, f"excedió el límite de {self._timeout_s} s") from None
            raise RuleError(rule.id, f"error al ejecutar: {e}") from None
        except sqlite3.Error as e:
            raise RuleError(rule.id, f"error al ejecutar: {e}") from None
