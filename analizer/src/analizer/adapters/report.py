"""Reporter de consola / archivo."""

from collections.abc import Iterable
from pathlib import Path
from typing import TextIO

from analizer.domain.models import Alarm

HEADER = "equipo_id | tipo_alarma | inicio | duracion_min"


def fmt_duracion(d: float) -> str:
    return str(int(d)) if float(d).is_integer() else f"{d:.2f}".rstrip("0")


def fmt_alarm(a: Alarm) -> str:
    return f"{a.equipo_id} | {a.tipo_alarma} | {a.inicio} | {fmt_duracion(a.duracion_min)}"


class ConsoleReporter:
    """Eventos (con --verbose) a `stream`; el estado final a `out_path` si se indica,
    si no a `stream`."""

    def __init__(self, stream: TextIO, verbose: bool = False, out_path: str | Path | None = None):
        self._stream = stream
        self._verbose = verbose
        self._out = Path(out_path) if out_path else None

    def event(self, change: str, alarm: Alarm) -> None:
        if self._verbose:
            print(f"[{change}] {fmt_alarm(alarm)}", file=self._stream, flush=True)

    def final(self, alarms: Iterable[Alarm]) -> None:
        text = "\n".join([HEADER, *(fmt_alarm(a) for a in alarms)]) + "\n"
        if self._out:
            self._out.write_text(text, encoding="utf-8")
        else:
            self._stream.write(text)
