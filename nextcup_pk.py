"""NextCup: fit/evaluate Tosri-only time curve; import predict(model, minutes, dose_mg)."""
import argparse
from bisect import bisect_left
from collections import defaultdict
import csv
import json
from math import isfinite, sqrt
from pathlib import Path
from statistics import mean

TARGET = "plasma_caffeine_mg_per_l"
DOSE = 96.34
MINUTES = (10, 20, 30, 40, 60, 90, 120, 240, 480, 720)
SOURCE = "https://archive.lib.cmu.ac.th/full/T/2009/phar0209nt_ch3.pdf#page=20"
FIELDS = {"subject_id", "time_min", "dose_mg", "below_lloq", TARGET}


def read_tosri(file):
    reader = csv.DictReader(file)
    if not FIELDS.issubset(reader.fieldnames or []):
        raise ValueError(f"Missing CSV columns: {sorted(FIELDS - set(reader.fieldnames or []))}")
    rows, keys = [], set()
    for row in reader:
        flag = int(row["below_lloq"])
        if flag not in (0, 1):
            raise ValueError("below_lloq must be 0 or 1")
        if flag == 1:
            continue
        subject = row["subject_id"].strip()
        t = float(row["time_min"])
        dose = float(row["dose_mg"])
        y = float(row[TARGET])
        if not subject or not (isfinite(t) and t > 0 and dose == DOSE and isfinite(y) and y >= 0):
            raise ValueError(f"Invalid uncensored sample at CSV line {reader.line_num}")
        if (subject, t) in keys:
            raise ValueError(f"Duplicate participant/time at CSV line {reader.line_num}")
        keys.add((subject, t))
        rows.append((subject, t, y))
    if len({person for person, _, _ in rows}) != 11 or len(rows) != 110:
        raise ValueError("Expected 11 people and 110 quantified measurements")
    if any(t not in MINUTES for _, t, _ in rows):
        raise ValueError("Unexpected study time")
    return rows


def fit(rows):
    rows = list(rows)
    groups = defaultdict(list)
    for _, time, concentration in rows:
        groups[time].append(concentration)
    times = sorted(groups)
    if len(times) < 2:
        raise ValueError("Training requires at least two distinct sampling times")
    return {"kind": "tosri_time_curve_v1", "dose_mg": DOSE,
            "units": "mg/L", "times_min": times, "time_unit": "min",
            "people": len({r[0] for r in rows}), "source": SOURCE,
            "concentrations": [mean(groups[t]) for t in times]}


def validate_curve(model):
    """Validate both the original v1 file and v1 exports with metadata."""
    if not isinstance(model, dict) or model.get("kind") != "tosri_time_curve_v1":
        raise ValueError("Expected a Tosri v1 reference curve")
    if (model.get("dose_mg") != DOSE or model.get("units") != "mg/L"
            or model.get("time_unit", "min") != "min"
            or model.get("people", 11) != 11 or model.get("source", SOURCE) != SOURCE):
        raise ValueError("Unexpected units, dose, cohort or source")
    if model.get("times_min") != list(MINUTES):
        raise ValueError("Expected the ten Tosri sampling times in minutes")
    values = model.get("concentrations")
    if not isinstance(values, list) or len(values) != len(MINUTES):
        raise ValueError("One concentration is required for every sampling time")
    if not all(type(v) in (int, float) and isfinite(v) and v > 0 for v in values):
        raise ValueError("Expected finite positive concentrations")


def predict(model, minutes, dose_mg=DOSE):
    if model["kind"] != "tosri_time_curve_v1" or dose_mg != model["dose_mg"]:
        raise ValueError("Only the fitted single-dose study protocol is supported")
    t, y = model["times_min"], model["concentrations"]
    if type(minutes) not in (int, float) or not isfinite(minutes) or not t[0] <= minutes <= t[-1]:
        raise ValueError(f"Time must be between {t[0]} and {t[-1]} minutes")
    hi = bisect_left(t, minutes)
    if minutes == t[hi]:
        return y[hi]
    lo = hi - 1
    return y[lo] + (y[hi] - y[lo]) * (minutes - t[lo]) / (t[hi] - t[lo])


def evaluate(rows):
    subjects = sorted({person for person, _, _ in rows})
    if len(subjects) < 2:
        raise ValueError("LOSO requires at least two participants")
    errors = {"constant": [], "time_curve": []}
    for person in subjects:
        train = [r for r in rows if r[0] != person]
        test = [r for r in rows if r[0] == person]
        constant = mean(r[2] for r in train)
        model = fit(train)
        for _, time, observed in test:
            errors["constant"].append(observed - constant)
            errors["time_curve"].append(observed - predict(model, time))
    return {"n_subjects": len(subjects), "n_samples": len(rows), "units": "mg/L",
            **{name: {"mae": mean(map(abs, err)), "rmse": sqrt(mean(e * e for e in err))}
               for name, err in errors.items()}}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    cmd = p.add_subparsers(dest="command", required=True)
    train = cmd.add_parser("train")
    train.add_argument("csv", type=Path)
    train.add_argument("--export", type=Path)
    inference = cmd.add_parser("predict")
    inference.add_argument("model", type=Path)
    inference.add_argument("minutes", type=float)
    inference.add_argument("--dose-mg", type=float, default=DOSE)
    args = p.parse_args()
    try:
        if args.command == "train":
            with args.csv.open(encoding="utf-8-sig", newline="") as source:
                rows = read_tosri(source)
            metrics = evaluate(rows)
            if args.export:
                # Never overwrite an existing artifact by accident.
                with args.export.open("x", encoding="utf-8") as out:
                    json.dump(fit(rows), out, indent=2, allow_nan=False)
            print(json.dumps(metrics, indent=2, allow_nan=False))
        else:
            model = json.loads(args.model.read_text(encoding="utf-8"))
            validate_curve(model)
            print(json.dumps({TARGET: predict(model, args.minutes, args.dose_mg)}))
    except (OSError, ValueError, KeyError, TypeError, OverflowError) as exc:
        p.error(str(exc))


if __name__ == "__main__":
    main()
