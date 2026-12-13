"""Las .sql incluidas sobre fixtures sintéticos, con casos límite."""

import pytest
from conftest import analyze, reading, ts


def racha(minutos: int, paso: int = 5):
    """Lecturas calientes de 0 a `minutos`, con una fría antes y otra después."""
    out = [reading(-paso, 4.0)]
    out += [reading(m, 9.0) for m in range(0, minutos + 1, paso)]
    out.append(reading(minutos + paso, 4.0))
    return out


def test_temp_exactamente_30_min_no_dispara(db, rules):
    assert analyze(db, rules, racha(30)) == []


def test_temp_35_min_dispara(db, rules):
    (a,) = analyze(db, rules, racha(35))
    assert (a.tipo_alarma, a.inicio, a.fin, a.duracion_min) == (
        "TEMP_ALTA_SOSTENIDA", ts(0), ts(35), 35.0)
    assert a.en_curso is False


def test_temp_umbral_estricto(db, rules):
    lecturas = [reading(m, 8.0) for m in range(0, 61, 5)]
    assert analyze(db, rules, lecturas) == []


def test_temp_racha_que_llega_al_final_esta_en_curso(db, rules):
    (a,) = analyze(db, rules, [reading(m, 9.0) for m in range(0, 36, 5)])
    assert a.en_curso is True


def test_temp_equipos_independientes(db, rules):
    lecturas = [reading(m, 9.0, "EQ_01") for m in range(0, 36, 5)]
    lecturas += [reading(m, 4.0, "EQ_02") for m in range(0, 36, 5)]
    assert [a.equipo_id for a in analyze(db, rules, lecturas)] == ["EQ_01"]


@pytest.mark.parametrize(("gap", "dispara"), [(15, False), (20, True)])
def test_sin_reporte_limite(db, rules, gap, dispara):
    lecturas = [reading(0), reading(5), reading(5 + gap), reading(10 + gap)]
    alarmas = analyze(db, rules, lecturas)
    if dispara:
        (a,) = alarmas
        assert (a.tipo_alarma, a.inicio, a.fin, a.duracion_min) == (
            "SIN_REPORTE", ts(5), ts(5 + gap), float(gap))
    else:
        assert alarmas == []
