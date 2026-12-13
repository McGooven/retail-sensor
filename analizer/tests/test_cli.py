import json
import os
from pathlib import Path

import pytest

from analizer import cli
from analizer.adapters import paths

FIXTURES = Path(__file__).parent / "fixtures"
ESPERADO = [
    "equipo_id | tipo_alarma | inicio | duracion_min",
    "EQ_01 | SIN_REPORTE | 2026-12-11 10:00:00 | 20",
    "EQ_02 | TEMP_ALTA_SOSTENIDA | 2026-12-11 10:00:00 | 35",
]


def correr(capsys, *args):
    code = cli.main(list(args))
    out = capsys.readouterr()
    return code, out.out, out.err


def test_csv_sintetico(capsys, tmp_path):
    code, out, _ = correr(capsys, "--input", "csv", "--path", str(FIXTURES / "lecturas.csv"),
                          "--db", str(tmp_path / "a.db"))
    assert code == 0
    assert out.splitlines() == ESPERADO


def test_verbose_muestra_eventos(capsys, tmp_path):
    _, out, _ = correr(capsys, "--input", "csv", "--path", str(FIXTURES / "lecturas.csv"),
                       "--db", str(tmp_path / "a.db"), "--verbose")
    assert "[nueva] EQ_01 | SIN_REPORTE" in out
    assert "[actualizada] EQ_02 | TEMP_ALTA_SOSTENIDA" in out


def test_out_escribe_archivo(capsys, tmp_path):
    destino = tmp_path / "salida.txt"
    code, out, _ = correr(capsys, "--input", "csv", "--path", str(FIXTURES / "lecturas.csv"),
                          "--db", str(tmp_path / "a.db"), "--out", str(destino))
    assert code == 0 and out == ""
    assert destino.read_text(encoding="utf-8").splitlines() == ESPERADO


def test_reproduccion_limpia_alarmas(capsys, tmp_path):
    args = ("--input", "csv", "--path", str(FIXTURES / "lecturas.csv"),
            "--db", str(tmp_path / "a.db"))
    correr(capsys, *args)
    _, out, _ = correr(capsys, *args)
    assert out.splitlines() == ESPERADO


def test_csv_invalido_sale_3(capsys, tmp_path):
    code, _, err = correr(capsys, "--input", "csv", "--path", str(FIXTURES / "invalido.csv"),
                          "--db", str(tmp_path / "a.db"))
    assert code == 3 and "línea 3" in err


def test_csv_inexistente_sale_3(capsys, tmp_path):
    code, _, _ = correr(capsys, "--input", "csv", "--path", str(tmp_path / "no.csv"),
                        "--db", str(tmp_path / "a.db"))
    assert code == 3


def test_stream_no_implementado(capsys, tmp_path):
    code, _, err = correr(capsys, "--input", "stream", "--db", str(tmp_path / "a.db"))
    assert code == 2 and "no implementado" in err


def test_check_rules_ok(capsys):
    code, out, _ = correr(capsys, "--check-rules")
    assert code == 0 and "TEMP_ALTA_SOSTENIDA" in out and "SIN_REPORTE" in out


def test_check_rules_con_regla_mala(capsys, tmp_path):
    cfg = tmp_path / "config.json"
    cfg.write_text(json.dumps({"rules": [{"id": "MALA", "query": "DELETE FROM lecturas"}]}),
                   encoding="utf-8")
    code, _, err = correr(capsys, "--check-rules", "--config", str(cfg))
    assert code == 2 and "MALA" in err


def test_regla_mala_no_procesa_datos(capsys, tmp_path):
    cfg = tmp_path / "config.json"
    cfg.write_text("{}", encoding="utf-8")
    db = tmp_path / "a.db"
    code, _, _ = correr(capsys, "--input", "csv", "--path", str(FIXTURES / "lecturas.csv"),
                        "--db", str(db), "--config", str(cfg))
    assert code == 2 and not db.exists()


def test_sin_argumentos_sale_2(capsys):
    with pytest.raises(SystemExit) as e:
        cli.main([])
    assert e.value.code == 2


def test_datos_reales(capsys, tmp_path):
    from dotenv import load_dotenv

    load_dotenv(paths.repo_root() / ".env")
    if not os.environ.get("INPUT_PATH"):
        pytest.skip("INPUT_PATH no definida")
    src = paths.resolve_from_root(os.environ["INPUT_PATH"])
    if not src.is_file():
        pytest.skip(f"no existe {src}")
    code, out, _ = correr(capsys, "--input", "csv", "--path", str(src),
                          "--db", str(tmp_path / "real.db"))
    assert code == 0
    assert out.splitlines()[1:] == [
        "EQ_04 | SIN_REPORTE | 2026-12-11 09:00:00 | 35",
        "EQ_02 | TEMP_ALTA_SOSTENIDA | 2026-12-11 14:20:00 | 40",
    ]


