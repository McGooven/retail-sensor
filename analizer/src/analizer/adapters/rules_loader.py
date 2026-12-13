"""Lee config.json + .sql y valida cada regla antes de procesar datos."""

import json
import re
import sqlite3
from pathlib import Path

from analizer.adapters.sqlite.rule_runner import REQUIRED
from analizer.domain.errors import ConfigError, RuleError
from analizer.domain.models import Rule

_LEADING = re.compile(r"\A(\s+|--[^\n]*\n?|/\*.*?\*/)*", re.DOTALL)
_ALLOWED_ACTIONS = {sqlite3.SQLITE_SELECT, sqlite3.SQLITE_READ, sqlite3.SQLITE_FUNCTION,
                    sqlite3.SQLITE_RECURSIVE}


def _deny_writes(action, *_args):
    return sqlite3.SQLITE_OK if action in _ALLOWED_ACTIONS else sqlite3.SQLITE_DENY


def _validate(rule: Rule, schema_sql: str) -> None:
    body = rule.query[len(_LEADING.match(rule.query).group(0)):]
    if not re.match(r"(SELECT|WITH)\b", body, re.IGNORECASE):
        raise RuleError(rule.id, "la consulta debe empezar con SELECT o WITH")
    con = sqlite3.connect(":memory:")
    try:
        con.executescript(schema_sql)
        con.set_authorizer(_deny_writes)  # rechaza INSERT/DELETE/... aunque empiece con WITH
        params = {**rule.params, "equipo_id": None, "ts": None}
        try:
            con.execute("EXPLAIN " + rule.query, params)
            cur = con.execute(rule.query, params)
        except sqlite3.ProgrammingError as e:
            raise RuleError(rule.id, f"parámetros o sentencia inválidos: {e}") from None
        except sqlite3.Error as e:
            raise RuleError(rule.id, f"la consulta no es válida: {e}") from None
        cols = [d[0] for d in cur.description]
    finally:
        con.close()
    missing = [c for c in REQUIRED if c not in cols]
    if missing:
        raise RuleError(rule.id, f"faltan columnas de salida: {', '.join(missing)}")


def _build(entry: object, base: Path) -> Rule:
    if not isinstance(entry, dict) or not isinstance(entry.get("id"), str) or not entry["id"]:
        raise ConfigError("cada regla debe ser un objeto con 'id' (texto)")
    rid = entry["id"]
    params = entry.get("params", {})
    if not isinstance(params, dict) or not all(
        isinstance(v, int | float) and not isinstance(v, bool) for v in params.values()
    ):
        raise RuleError(rid, "'params' debe ser un objeto con valores numéricos")
    if ("query" in entry) == ("query_file" in entry):
        raise RuleError(rid, "debe definir exactamente uno de 'query' o 'query_file'")
    if "query_file" in entry:
        path = base / entry["query_file"]
        if not path.is_file():
            raise RuleError(rid, f"no existe el archivo {path}")
        query = path.read_text(encoding="utf-8")
    else:
        query = entry["query"]
    if not isinstance(query, str):
        raise RuleError(rid, "la consulta debe ser texto")
    return Rule(rid, query, params, entry.get("description", ""), bool(entry.get("enabled", True)))


def load_rules(config_path: str | Path, schema_sql: str) -> list[Rule]:
    """`query_file` es relativo al directorio del config (resources/)."""
    path = Path(config_path)
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except OSError as e:
        raise ConfigError(f"no se pudo leer {path}: {e.strerror}") from None
    except json.JSONDecodeError as e:
        raise ConfigError(f"JSON inválido en {path}: {e}") from None
    if not isinstance(data, dict) or not isinstance(data.get("rules"), list):
        raise ConfigError(f"{path}: falta la lista 'rules'")
    rules: list[Rule] = []
    for entry in data["rules"]:
        rule = _build(entry, path.parent)
        if any(r.id == rule.id for r in rules):
            raise RuleError(rule.id, "id duplicado")
        _validate(rule, schema_sql)
        rules.append(rule)
    return rules
