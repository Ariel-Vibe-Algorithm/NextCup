"""Synthetic data only. No original study files are needed."""
import csv
import io
import json
from pathlib import Path
import tempfile
import unittest

from nextcup_curve_adapter import load_model, predict_hours, predict_minutes
from nextcup_pk import DOSE, MINUTES, TARGET, fit, read_tosri


def fixture():
    stream = io.StringIO()
    out = csv.writer(stream)
    out.writerow(["subject_id", "time_min", "dose_mg", "below_lloq", TARGET])
    for person in range(11):
        out.writerow([person, 0, DOSE, 1, ""])
        for minute in MINUTES:
            out.writerow([person, minute, DOSE, 0, 1 + minute / 100 + person / 10])
    return stream.getvalue()


class TestCurveAdapter(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "caffeine_model.json"
        self.artifact = fit(read_tosri(io.StringIO(fixture())))

    def load(self, **updates):
        self.path.write_text(json.dumps({**self.artifact, **updates}), encoding="utf8")
        return load_model(self.path)

    def test_round_trip_synthetic_fixture(self):
        model = self.load()
        self.assertEqual(model["artifact"], self.artifact)
        for minute in (*MINUTES, 35):
            self.assertAlmostEqual(predict_minutes(model, minute), 1.5 + minute / 100)
            self.assertAlmostEqual(predict_hours(model, minute / 60), 1.5 + minute / 100)

    def test_original_format(self):
        for key in ("people", "time_unit", "source"):
            del self.artifact[key]
        self.assertAlmostEqual(predict_hours(self.load(), 1), 2.1)

    def test_bad_time(self):
        model = self.load()
        for t in (0, 9, 721, float("inf"), float("nan"), None, "", "60", True):
            with self.subTest(t=t), self.assertRaises(ValueError):
                predict_minutes(model, t)

    def test_bad_model(self):
        with self.assertRaises(FileNotFoundError):
            load_model(self.path)
        self.path.write_text("{", encoding="utf8")
        with self.assertRaises(ValueError):
            load_model(self.path)
        shifted = list(MINUTES)
        shifted[4] = 63
        for patch in ({"kind": "unknown"}, {"times_min": shifted}, {"dose_mg": 100},
                      {"times_min": [10, 60, 720]}, {"units": "ng/mL"}, {"people": 12},
                      {"source": "other"}, {"time_unit": "h"}, {"concentrations": []},
                      {"concentrations": [float("nan")] * 10}, {"concentrations": [-1] * 10}):
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                self.load(**patch)

    def test_csv_rejects_duplicate_and_missing_samples(self):
        data = fixture()
        lines = data.splitlines()
        for invalid in (data + lines[-1], "\n".join(lines[:-1]), data.replace(",60,", ",63,")):
            with self.assertRaises(ValueError):
                read_tosri(io.StringIO(invalid))
