"""Puertos del core: el de entrada (caso de uso) y los de salida."""

from collections.abc import Iterable
from typing import Protocol

from analizer.domain.models import Alarm, AlarmCandidate, Reading, Rule, Summary

# Resultado de AlarmStore.upsert
NUEVA = "nueva"
ACTUALIZADA = "actualizada"


class AnalyzeReadings(Protocol):
    """Puerto de entrada."""

    def run(self, source: "ReadingSource", rules: list[Rule]) -> Summary: ...


class ReadingSource(Protocol):
    """Lecturas en orden de llegada (cronológico por equipo)."""

    def __iter__(self): ...


class ReadingStore(Protocol):
    def save(self, reading: Reading) -> bool:
        """True si la lectura es nueva; False si ya existía."""
        ...


class RuleEvaluator(Protocol):
    def evaluate(self, rule: Rule, equipo_id: str, ts: str) -> list[AlarmCandidate]: ...


class AlarmStore(Protocol):
    def reset(self) -> None: ...

    def upsert(self, candidate: AlarmCandidate, tipo_alarma: str) -> str | None:
        """NUEVA, ACTUALIZADA o None si no hubo cambios."""
        ...

    def all(self) -> list[Alarm]:
        """Alarmas ordenadas por inicio."""
        ...


class Reporter(Protocol):
    def event(self, change: str, alarm: Alarm) -> None: ...

    def final(self, alarms: Iterable[Alarm]) -> None: ...
