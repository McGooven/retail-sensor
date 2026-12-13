"""Motor: lectura -> guardar -> evaluar reglas del equipo -> upsert de alarmas."""

from analizer.application.ports import (
    ACTUALIZADA,
    NUEVA,
    AlarmStore,
    ReadingSource,
    ReadingStore,
    Reporter,
    RuleEvaluator,
)
from analizer.domain.models import Alarm, Rule, Summary


class Analyzer:
    def __init__(
        self,
        readings: ReadingStore,
        alarms: AlarmStore,
        evaluator: RuleEvaluator,
        reporter: Reporter,
    ):
        self._readings = readings
        self._alarms = alarms
        self._evaluator = evaluator
        self._reporter = reporter

    def run(self, source: ReadingSource, rules: list[Rule]) -> Summary:
        summary = Summary()
        active = [r for r in rules if r.enabled]
        for reading in source:
            summary.lecturas += 1
            if not self._readings.save(reading):
                summary.duplicadas += 1
                continue
            for rule in active:
                for cand in self._evaluator.evaluate(rule, reading.equipo_id, reading.timestamp):
                    change = self._alarms.upsert(cand, rule.id)
                    if change is None:
                        continue
                    if change == NUEVA:
                        summary.alarmas_nuevas += 1
                    elif change == ACTUALIZADA:
                        summary.alarmas_actualizadas += 1
                    self._reporter.event(
                        change,
                        Alarm(
                            cand.equipo_id, rule.id, cand.inicio, cand.fin,
                            cand.duracion_min, cand.en_curso,
                        ),
                    )
        self._reporter.final(self._alarms.all())
        return summary
