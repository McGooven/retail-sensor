"""Stub de la fuente en streaming (`--input stream`)."""

from analizer.domain.errors import ConfigError


class StreamSource:
    def __init__(self, *_args, **_kwargs):
        raise ConfigError("--input stream: no implementado (usar --input csv)")
