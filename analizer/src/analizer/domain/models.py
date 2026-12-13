"""Modelos del dominio (sin dependencias de infraestructura)."""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Reading:
    timestamp: str  # YYYY-MM-DD HH:MM:SS, sin zona horaria
    equipo_id: str
    temperatura_c: float | None
    estado: str  # 'on' | 'off'


@dataclass(frozen=True)
class Rule:
    id: str
    query: str
    params: dict[str, float] = field(default_factory=dict)
    description: str = ""
    enabled: bool = True


@dataclass(frozen=True)
class AlarmCandidate:
    """Fila devuelta por una consulta de regla (sin tipo_alarma)."""

    equipo_id: str
    inicio: str
    fin: str
    duracion_min: float
    en_curso: bool = False


@dataclass(frozen=True)
class Alarm:
    equipo_id: str
    tipo_alarma: str
    inicio: str
    fin: str
    duracion_min: float
    en_curso: bool = False


@dataclass
class Summary:
    lecturas: int = 0
    duplicadas: int = 0
    alarmas_nuevas: int = 0
    alarmas_actualizadas: int = 0
