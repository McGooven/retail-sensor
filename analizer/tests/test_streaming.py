"""Alarmas visibles mientras se procesa, y alarmas crecientes sin duplicarse."""

import sqlite3

import pytest
from conftest import Silent, analyze, reading, ts

from analizer.adapters.sqlite.rule_runner import SqliteRuleRunner
from analizer.domain.errors import RuleError
from analizer.domain.models import Rule


def alarmas_en_bd(db):
    con = sqlite3.connect(db)
    try:
        return con.execute("SELECT tipo_alarma, fin, duracion_min FROM alarmas").fetchall()
    finally:
        con.close()


def test_alarma_visible_antes_de_terminar_la_fuente(db, rules):
    vistas = []

    def fuente():
        for m in range(0, 36, 5):
            yield reading(m, 9.0)
        vistas.append(alarmas_en_bd(db))  # la fuente aún no terminó
        yield reading(40, 4.0)

    analyze(db, rules, fuente())
    assert vistas[0] == [("TEMP_ALTA_SOSTENIDA", ts(35), 35.0)]


def test_alarma_creciente_se_actualiza_sin_duplicar(db, rules):
    pasos = []

    def fuente():
        for m in range(0, 51, 5):
            yield reading(m, 9.0)
            if m >= 35:
                pasos.append(alarmas_en_bd(db))

    analyze(db, rules, fuente())
    pasos.append(alarmas_en_bd(db))
    assert [len(p) for p in pasos[:-1]] == [1, 1, 1, 1]
    assert [p[0][2] for p in pasos[:-1]] == [35.0, 40.0, 45.0, 50.0]


def test_lectura_duplicada_se_ignora(db, rules):
    class Cuenta(Silent):
        n = 0

        def event(self, change, alarm):
            self.n += 1

    rep = Cuenta()
    lecturas = [reading(m, 9.0) for m in range(0, 36, 5)]
    analyze(db, rules, lecturas, rep)
    n = rep.n
    analyze(db, rules, lecturas, rep)  # misma BD: todo duplicado
    assert rep.n == n and len(alarmas_en_bd(db)) == 1


def test_reglas_deshabilitadas_no_corren(db, rules):
    off = [Rule(r.id, r.query, r.params, r.description, enabled=False) for r in rules]
    assert analyze(db, off, [reading(m, 9.0) for m in range(0, 61, 5)]) == []


def test_timeout_de_regla(db, rules):
    analyze(db, rules, [reading(0)])  # crea la BD
    lenta = Rule("LENTA", "WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM c) "
                 "SELECT max(x) AS equipo_id, 1 AS inicio, 1 AS fin, 1 AS duracion_min FROM c")
    runner = SqliteRuleRunner(db, timeout_s=0.2)
    try:
        with pytest.raises(RuleError, match="LENTA"):
            runner.evaluate(lenta, "EQ_01", ts(0))
    finally:
        runner.close()
