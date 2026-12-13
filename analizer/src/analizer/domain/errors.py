"""Errores del dominio; cada uno corresponde a un código de salida de la CLI."""


class ConfigError(Exception):
    """Error de configuración o reglas (código de salida 2)."""


class RuleError(ConfigError):
    """Error en una regla concreta; el mensaje nombra su id."""

    def __init__(self, rule_id: str, message: str):
        super().__init__(f"regla '{rule_id}': {message}")
        self.rule_id = rule_id


class DataError(Exception):
    """Error en los datos de entrada (código de salida 3)."""
