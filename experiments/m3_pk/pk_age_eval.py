"""Additional age/weight comparisons on Tosri; independent of the UI."""
import csv
import json
import sys
import numpy as np
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from pk_m3 import TIMES, basis, fit_at_ka, train, predict

def read_input(path):
    group = {}
    with open(path, newline="", encoding="utf-8-sig") as file:
        for r in csv.DictReader(file):
            t = float(r["time_hours"])
            if t == 0:
                continue
            x = [float(r[k]) for k in ("weight_kg", "height_m", "age_years")]
            y = float(r["caffeine_mg_l"])
            assert np.isfinite([t, y, *x]).all() and min(t, y, *x) > 0
            row = group.setdefault(r["subject_id"], (x, {}))
            assert row[0] == x and t not in row[1]
            row[1][t] = y
    X, Y = [], []
    for x, pairs in group.values():
        assert len(pairs) == len(TIMES) and np.allclose(sorted(pairs), TIMES, atol=.004)
        X.append(x)
        Y.append([pairs[t] for t in sorted(pairs)])
    return np.asarray(X), np.asarray(Y)

def evaluate(X, Y, alpha=10):
    keys = ["linear", "bateman", "empirical", "age_weight_ke", "age_weight_amplitude_and_ke"]
    es = {k: [] for k in keys}
    for idx, (x, y) in enumerate(zip(X, Y)):
        mask = np.arange(len(X)) != idx
        m = train(X[mask, :2], Y[mask])
        a0, ke0, ka = m["amplitude"], m["ke"], m["ka"]
        params = np.log([fit_at_ka(v, ka)[1:] for v in Y[mask]])
        reg = make_pipeline(StandardScaler(), Ridge(alpha=alpha)).fit(X[mask][:, [0, 2]], params)
        scale = np.exp(reg.predict(x[[0, 2]][None, :])[0] - params.mean(axis=0))
        ke = ke0*scale[1]
        assert 0 < ke < ka
        estim = [predict(m, TIMES, "linear"), predict(m, TIMES), Y[mask].mean(axis=0),
                 a0*basis(TIMES,ka,ke), a0*scale[0]*basis(TIMES,ka,ke)]
        for k, p in zip(keys, estim):
            es[k].append(p-y)
    out = {}
    for window, sl in [("all",slice(None)),("first_hour",slice(0,5)),("4_8_12h",slice(-3,None))]:
        losses = {k: np.array(v)[:, sl] for k,v in es.items()}
        bat = np.abs(losses["bateman"]).mean(axis=1)
        emp = np.abs(losses["empirical"]).mean(axis=1)
        out[window] = {k:dict(mae=np.abs(v).mean(),rmse=np.sqrt((v**2).mean()),
                           people_better_than_bateman=int((np.abs(v).mean(axis=1)<bat).sum()),
                           people_better_than_empirical=int((np.abs(v).mean(axis=1)<emp).sum()))
                       for k,v in losses.items()}
    return out

if __name__ == "__main__":
    X,Y=read_input(sys.argv[1])
    # Alpha is fixed before each evaluation, not selected on test people.
    print(json.dumps({"n":len(X),"primary_alpha_10":evaluate(X,Y),
                      "sensitivity_alpha_3":evaluate(X,Y,3),
                      "sensitivity_alpha_30":evaluate(X,Y,30)}, indent=2))
