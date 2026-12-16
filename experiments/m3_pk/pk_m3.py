"""Research-only M3 evaluation. CSV: subject_id,time_hours,caffeine_mg_l,weight_kg,height_m."""
import argparse
import csv
import json
from pathlib import Path

import joblib
import numpy as np
from scipy.optimize import minimize_scalar
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

TIMES = np.array([1/6, 1/3, .5, 2/3, 1, 1.5, 2, 4, 8, 12])
ALPHA = 10

def load_csv(path):
    grouped = {}
    with open(path, newline="", encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            t = float(r["time_hours"])
            if t == 0:  # Pre-dose values below quantification are not zero.
                continue
            y = float(r["caffeine_mg_l"])
            profile = [float(r["weight_kg"]), float(r["height_m"])]
            if not all(np.isfinite(v) and v > 0 for v in [t, y, *profile]):
                raise ValueError("Expected finite positive values; check units and quantification")
            d = grouped.setdefault(r["subject_id"], {"x": profile, "obs": {}})
            if d["x"] != profile or t in d["obs"]:
                raise ValueError("Inconsistent profile or duplicate subject/time")
            d["obs"][t] = y
    xs, ys = [], []
    for d in grouped.values():
        ts = sorted(d["obs"])
        if len(ts) != len(TIMES) or not np.allclose(ts, TIMES, atol=.004):
            raise ValueError("Expected ten Tosri time points in hours for each subject")
        xs.append(d["x"])
        ys.append([d["obs"][t] for t in ts])
    if len(xs) < 4:
        raise ValueError("Need several independent subjects")
    return np.asarray(xs), np.asarray(ys)

def basis(t, ka, ke):
    return np.exp(-ke*t) - np.exp(-ka*t)

def fit_at_ka(y, ka):
    def trial(ke):
        b = basis(TIMES, ka, ke)
        a = np.dot(b, y) / np.dot(b, b)
        return np.sum((y - a*b)**2), a
    ke = minimize_scalar(lambda k: trial(k)[0], bounds=(.025, min(.8, ka-.04)),
                         method="bounded", options={"xatol": 1e-10}).x
    score, amplitude = trial(ke)
    return score, amplitude, ke

def train(x, y):
    pooled = y.mean(axis=0)
    ka = minimize_scalar(lambda k: fit_at_ka(pooled, k)[0], bounds=(1, 24),
                         method="bounded", options={"xatol": 1e-9}).x
    _, a, k = fit_at_ka(pooled, ka)
    per_person = np.log(np.asarray([fit_at_ka(v, ka)[1:] for v in y]))
    profiles = {}
    for name, idx in [("weight", [0]), ("height_weight", [0, 1])]:
        model = make_pipeline(StandardScaler(), Ridge(alpha=ALPHA))
        model.fit(x[:, idx], per_person)
        profiles[name] = {"columns": idx, "model": model}
    return {"ka": ka, "amplitude": a, "ke": k, "log_center": per_person.mean(axis=0),
            "line": np.polyfit(TIMES, pooled, 1), "profiles": profiles,
            "n_subjects": len(x), "reference_dose_mg": 96.34}

def predict(model, t, mode="bateman", weight_kg=None, height_m=None):
    t = np.asarray(t, dtype=float)
    if not np.isfinite(t).all() or np.any((t < TIMES[0]) | (t > TIMES[-1])):
        raise ValueError("Use times between 10 minutes and 12 hours")
    if mode == "linear":
        return np.maximum(0, np.polyval(model["line"], t))
    if mode not in {"bateman", "weight", "height_weight"}:
        raise ValueError("Unknown prediction mode")
    a, k = model["amplitude"], model["ke"]
    if mode != "bateman":
        p = model["profiles"][mode]
        fields = [weight_kg, height_m]
        x = np.asarray([[fields[i] for i in p["columns"]]], dtype=float)
        if not np.isfinite(x).all() or np.any(x <= 0):
            raise ValueError("Supply the required positive profile inputs")
        log_delta = p["model"].predict(x)[0] - model["log_center"]
        a, k = np.asarray([a, k])*np.exp(log_delta)
        if not (np.isfinite(a) and a > 0 and 0 < k < model["ka"]):
            raise ValueError("Profile outside the model's usable range")
    return a*basis(t, model["ka"], k)

def evaluate(x, y):
    errors = {mode: [] for mode in ["linear", "bateman", "weight", "height_weight"]}
    for i in range(len(x)):
        keep = np.arange(len(x)) != i
        model = train(x[keep], y[keep])
        for mode in errors:
            errors[mode].append(predict(model, TIMES, mode, *x[i]) - y[i])
    baseline = np.abs(errors["bateman"]).mean(axis=1)
    output = {}
    for mode, err in errors.items():
        err = np.asarray(err)
        output[mode] = dict(mae=float(np.abs(err).mean()), rmse=float(np.sqrt((err**2).mean())),
                            mae_first_hour=float(np.abs(err[:, :5]).mean()),
                            mae_4_to_12h=float(np.abs(err[:, -3:]).mean()),
                            people_beating_bateman=int(np.sum(np.abs(err).mean(axis=1) < baseline)))
    return output

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("csv", help="long-format research CSV; units shown in README")
    parser.add_argument("--output", default="m3_run")
    args = parser.parse_args()
    x, y = load_csv(args.csv)
    report = evaluate(x, y)
    folder = Path(args.output)
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "metrics.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    file = folder / "pk_model.joblib"
    joblib.dump(train(x, y), file)
    # Load only an artifact you created or otherwise trust.
    loaded = joblib.load(file)
    for mode in report:
        c = predict(loaded, TIMES, mode, *np.median(x, axis=0))
        assert c.shape == TIMES.shape and np.isfinite(c).all() and (c >= 0).all()
    print(json.dumps(report, indent=2))

if __name__ == "__main__":
    main()
