"""Localización de la raíz del repo, el schema compartido y la config por defecto.

Decisión: la raíz es el primer directorio ancestro que contiene `db/schema.sql`,
buscando desde este archivo (funciona con la instalación editable de `uv run`) y,
si falla, desde el cwd. Así no depende del directorio desde donde se invoque la CLI.
"""

from pathlib import Path

from analizer.domain.errors import ConfigError

_SCHEMA = Path("db") / "schema.sql"


def _search(start: Path) -> Path | None:
    for d in (start, *start.parents):
        if (d / _SCHEMA).is_file():
            return d
    return None


def repo_root() -> Path:
    root = _search(Path(__file__).resolve().parent) or _search(Path.cwd().resolve())
    if root is None:
        raise ConfigError("no se encontró la raíz del repo (falta db/schema.sql)")
    return root


def read_schema() -> str:
    return (repo_root() / _SCHEMA).read_text(encoding="utf-8")


def default_config() -> Path:
    return repo_root() / "analizer" / "resources" / "config.json"


def resolve_from_root(value: str) -> Path:
    """Rutas relativas de las variables de entorno se resuelven contra la raíz del repo."""
    p = Path(value)
    return p if p.is_absolute() else repo_root() / p
