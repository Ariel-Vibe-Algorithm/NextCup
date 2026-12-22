"""M3 evaluation. Only group statistics may leave the private workspace."""
import csv
import io
import os
from pathlib import Path
from urllib.request import urlopen

import numpy as np
from pypdf import PdfReader
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeRegressor

import pk_age_eval
import pk_m3
import prepare_tosri as prep

PDF = "https://archive.lib.cmu.ac.th/full/T/2009/phar0209nt_ch3.pdf"
SEED = 42
TIMES = np.array(prep.MINUTES)


def thesis_rows():
    """Read chapter 3 in memory. The pinned PDF layout is checked before use."""
    local = os.getenv("NEXTCUP_TOSRI_PDF")
    if local:
        pdf = PdfReader(local)
    else:
        with urlopen(PDF, timeout=45) as response:
            pdf = PdfReader(io.BytesIO(response.read()))

    table2 = pdf.pages[1].extract_text(extraction_mode="layout").splitlines()
    profiles = {}
    for row in table2[7:18]:
        person, age, weight, height, _bmi = row.split()
        profiles[int(person)] = (float(weight), float(height), float(age))

    table = [s.strip() for s in pdf.pages[19].extract_text().splitlines()]
    if not ("12B" in table[1] and "ng/mL" in table[1] and "consumption" in table[1]):
        raise ValueError("Check Table 12B and its units")
    hours = np.array(table[4].split(), dtype=float)
    people = [int(s) for s in table[5:16]]
    if (set(profiles) != prep.EXPECTED_IDS or set(people) != prep.EXPECTED_IDS
            or not np.allclose(hours * 60, [0, *prep.MINUTES], atol=.21)
            or table[16:27] != ["<LLQ"] * 11):
        raise ValueError("Unexpected subjects, measurement times or predose values")
    # One column per time point. Each column follows the subject IDs in 12B.
    rows = []
    for i, minute in enumerate(prep.MINUTES):
        for j, person in enumerate(people):
            value = float(table[27 + i * 11 + j]) / 1000  # ng/mL -> mg/L, once
            rows.append((person, minute / 60, value, *profiles[person]))
    return sorted(rows)


def load_study():
    """Return a stable person-by-time matrix, independent of CSV row order."""
    local = os.getenv("NEXTCUP_PREPARED_CSV")
    if local:
        with Path(local).open(encoding="utf-8-sig", newline="") as f:
            rows = sorted((prep.subject_id(r["subject_id"]), float(r["time_hours"]),
                           float(r["caffeine_mg_l"]), float(r["weight_kg"]),
                           float(r["height_m"]), float(r["age_years"]))
                          for r in csv.DictReader(f))
    else:
        rows = thesis_rows()
    expected = [(s, t / 60) for s in sorted(prep.EXPECTED_IDS) for t in prep.MINUTES]
    if len(rows) != len(expected) or any(
        row[0] != person or abs(row[1] - hour) > 1e-8
        for row, (person, hour) in zip(rows, expected)
    ):
        raise ValueError("Need 11 distinct people with all ten times, no duplicates")
    values = np.asarray(rows, dtype=float)
    if not np.isfinite(values).all() or values.min() <= 0:
        raise ValueError("Study values must be positive and finite")
    y = values[:, 2].reshape(11, 10)
    profiles = values[:, 3:].reshape(11, 10, 3)
    if not (profiles == profiles[:, :1, :]).all():
        raise ValueError("Inconsistent participant profile")
    return profiles[:, 0, :], y


def metrics(error):
    return float(np.abs(error).mean()), float(np.sqrt((error ** 2).mean()))


def evaluate(x, y):
    """Hold out the same full participant for every time-only model."""
    names = ("constant", "curve", "ridge", "tree", "forest")
    predictions = {name: np.full(y.shape, np.nan) for name in names}
    train_mae = []
    for person in range(len(y)):
        train = np.delete(y, person, axis=0)
        assert train.shape == (10, 10)
        curve = train.mean(axis=0)
        predictions["constant"][person] = train.mean()
        predictions["curve"][person] = curve
        train_mae.append(np.abs(train - curve).mean())

        # Same settings as the team's small training experiment, now on all folds.
        models = {
            "ridge": make_pipeline(StandardScaler(), Ridge(alpha=10)),
            "tree": DecisionTreeRegressor(max_depth=3, min_samples_leaf=4, random_state=SEED),
            "forest": RandomForestRegressor(n_estimators=128, max_depth=3,
                                            min_samples_leaf=4, random_state=SEED, n_jobs=1),
        }
        times = pk_m3.TIMES.reshape(-1, 1)
        for name, model in models.items():
            model.fit(np.tile(times, (len(train), 1)), train.ravel())
            predictions[name][person] = np.maximum(0, model.predict(times))

    assert all(np.isfinite(p).all() and p.size == 110 for p in predictions.values())
    scores = {name: metrics(p - y) for name, p in predictions.items()}
    # Reuse the team's Bateman/Ridge evaluation unchanged. It computes the same folds.
    research = pk_age_eval.evaluate(x, y)["all"]
    assert np.allclose(scores["curve"], [research["empirical"][k] for k in ("mae", "rmse")])
    for name in ("linear", "bateman", "age_weight_ke", "age_weight_amplitude_and_ke"):
        scores[name] = (float(research[name]["mae"]), float(research[name]["rmse"]))
    error = predictions["curve"] - y
    stats = dict(train_mae=float(np.mean(train_mae)),
                 under=int((error < 0).sum()), over=int((error > 0).sum()),
                 under_mae=float(np.abs(error[error < 0]).mean()),
                 over_mae=float(np.abs(error[error > 0]).mean()),
                 early=metrics(error[:, TIMES <= 60])[0], late=metrics(error[:, TIMES >= 240])[0],
                 within20=int((np.abs(error) <= .2 * y).sum()),
                 better=research["age_weight_ke"]["people_better_than_empirical"])
    return scores, stats, predictions["curve"]


def sample_test(y, curve):
    """Fixed reproducibility sample. No sorting by outcomes, no retries."""
    indices = np.random.default_rng(SEED).choice(110, size=30, replace=False)
    actual = y.ravel()[indices]
    predicted = curve.ravel()[indices]
    errors = predicted - actual
    inside = np.abs(errors) <= .2 * actual
    rows = list(zip(np.tile(TIMES, 11)[indices], actual, predicted, errors, inside))
    return rows, metrics(errors), int(inside.sum())
