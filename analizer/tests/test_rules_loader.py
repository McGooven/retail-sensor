import json

import pytest

from analizer.adapters import paths
from analizer.adapters.rules_loader import load_rules
from analizer.domain.errors import ConfigError, RuleError

OK_SQL = "SELECT equipo_id, timestamp AS inicio, timestamp AS fin, 1.0 AS duracion_min FROM lecturas"


def cargar(tmp_path, rule: dict, sql: str | None = None):
    if sql is not None:
        (tmp_path / "r.sql").write_text(sql, encoding="utf-8")
        rule = {**rule, "query_file": "r.sql"}
    cfg = tmp_path / "config.json"
    cfg.write_text(json.dumps({"rules": [{"id": "R1", **rule}]}), encoding="utf-8")
    return load_rules(cfg, paths.read_schema())


def test_regla_valida(tmp_path):
    (r,) = cargar(tmp_path, {}, OK_SQL)
    assert r.id == "R1" and r.enabled


def test_query_inline(tmp_path):
    assert cargar(tmp_path, {"query": OK_SQL})[0].query == OK_SQL


@pytest.mark.parametrize("sql", [
    OK_SQL + "; SELECT 1",
    "INSERT INTO lecturas (timestamp, equipo_id, estado) VALUES ('a','b','on')",
    "DELETE FROM lecturas",
    "WITH x AS (SELECT 1) DELETE FROM lecturas",
    "SELECT equipo_id, timestamp AS inicio FROM lecturas",
    "SELEC 1",
])
def test_sql_invalido(tmp_path, sql):
    with pytest.raises(RuleError, match="R1"):
        cargar(tmp_path, {}, sql)


def test_parametro_faltante(tmp_path):
    with pytest.raises(RuleError, match="R1"):
        cargar(tmp_path, {}, OK_SQL + " WHERE temperatura_c > :umbral")


def test_archivo_inexistente(tmp_path):
    with pytest.raises(RuleError, match="R1"):
        cargar(tmp_path, {"query_file": "no_existe.sql"})


def test_id_duplicado(tmp_path):
    (tmp_path / "r.sql").write_text(OK_SQL, encoding="utf-8")
    cfg = tmp_path / "config.json"
    regla = {"id": "R1", "query_file": "r.sql"}
    cfg.write_text(json.dumps({"rules": [regla, regla]}), encoding="utf-8")
    with pytest.raises(RuleError, match="duplicado"):
        load_rules(cfg, paths.read_schema())


def test_json_mal_formado(tmp_path):
    cfg = tmp_path / "config.json"
    cfg.write_text("{ no es json", encoding="utf-8")
    with pytest.raises(ConfigError):
        load_rules(cfg, paths.read_schema())
