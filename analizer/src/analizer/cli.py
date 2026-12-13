"""CLI: `analizer --input csv --path <csv>`, `--input stream`, `--check-rules`.

Códigos de salida: 0 OK, 2 error de configuración o reglas, 3 error de datos de entrada.
"""

import argparse
import os
import sys
from pathlib import Path

from dotenv import load_dotenv

from analizer.adapters import paths
from analizer.adapters.report import ConsoleReporter
from analizer.adapters.rules_loader import load_rules
from analizer.adapters.sources.csv_source import CsvSource
from analizer.adapters.sources.stream_source import StreamSource
from analizer.adapters.sqlite.rule_runner import SqliteRuleRunner
from analizer.adapters.sqlite.store import SqliteStore
from analizer.application.analyze import Analyzer
from analizer.domain.errors import ConfigError, DataError

EXIT_OK, EXIT_CONFIG, EXIT_DATA = 0, 2, 3


def _parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="analizer", description="Analizer de lecturas de sensores")
    p.add_argument("--input", choices=["csv", "stream"], help="tipo de fuente")
    p.add_argument("--path", help="CSV de lecturas (por defecto INPUT_PATH)")
    p.add_argument("--config", help="config.json de reglas")
    p.add_argument("--db", help="archivo SQLite (por defecto DB_PATH)")
    p.add_argument("--out", help="archivo donde escribir el estado final de alarmas")
    p.add_argument("--verbose", action="store_true", help="imprime cada alarma nueva/actualizada")
    p.add_argument("--check-rules", action="store_true", help="solo valida las reglas")
    return p


def _env_path(name: str) -> Path | None:
    value = os.environ.get(name)
    return paths.resolve_from_root(value) if value else None


def _run(args: argparse.Namespace, parser: argparse.ArgumentParser) -> None:
    load_dotenv(paths.repo_root() / ".env")
    config = Path(args.config) if args.config else paths.default_config()
    rules = load_rules(config, paths.read_schema())
    if args.check_rules:
        print(f"OK: {len(rules)} reglas válidas ({', '.join(r.id for r in rules)})")
        return
    if args.input is None:
        parser.error("indique --input csv|stream o --check-rules")
    if args.input == "stream":
        StreamSource()
    src = Path(args.path) if args.path else _env_path("INPUT_PATH")
    db = Path(args.db) if args.db else _env_path("DB_PATH")
    if src is None:
        raise ConfigError("falta --path o INPUT_PATH")
    if db is None:
        raise ConfigError("falta --db o DB_PATH")
    source = CsvSource(src)
    store = SqliteStore(db)
    runner = SqliteRuleRunner(db)
    try:
        store.reset()  # --input csv es una reproducción completa
        reporter = ConsoleReporter(sys.stdout, args.verbose, args.out)
        Analyzer(store, store, runner, reporter).run(source, rules)
    finally:
        runner.close()
        store.close()


def main(argv: list[str] | None = None) -> int:
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")  # consolas Windows con codepage ANSI
    parser = _parser()
    args = parser.parse_args(argv)
    try:
        _run(args, parser)
    except ConfigError as e:
        print(f"error de configuración: {e}", file=sys.stderr)
        return EXIT_CONFIG
    except DataError as e:
        print(f"error de datos: {e}", file=sys.stderr)
        return EXIT_DATA
    return EXIT_OK
