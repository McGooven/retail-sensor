from datetime import datetime, timedelta

import pytest

from analizer.adapters import paths
from analizer.adapters.rules_loader import load_rules
from analizer.adapters.sqlite.rule_runner import SqliteRuleRunner
from analizer.adapters.sqlite.store import SqliteStore
from analizer.application.analyze import Analyzer
from analizer.domain.models import Reading

T0 = datetime(2026, 12, 11, 10, 0, 0)


def ts(minutes: int) -> str:
    return (T0 + timedelta(minutes=minutes)).strftime("%Y-%m-%d %H:%M:%S")


def reading(minutes: int, temp: float = 4.0, equipo: str = "EQ_01") -> Reading:
    return Reading(ts(minutes), equipo, temp, "on")


@pytest.fixture
def rules():
    return load_rules(paths.default_config(), paths.read_schema())


@pytest.fixture
def db(tmp_path):
    return tmp_path / "t.db"


class Silent:
    def event(self, change, alarm): ...
    def final(self, alarms): ...


def analyze(db, rules, source, reporter=None):
    """Corre el motor sobre `source` y devuelve las alarmas finales."""
    store, runner = SqliteStore(db), SqliteRuleRunner(db)
    try:
        Analyzer(store, store, runner, reporter or Silent()).run(source, rules)
        return store.all()
    finally:
        runner.close()
        store.close()


