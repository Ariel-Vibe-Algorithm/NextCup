"""NextCup: three regressors, common 30-row subsample, unseen subjects in test."""
import argparse
import csv
import json
from pathlib import Path
import joblib
import numpy as np
import sklearn
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeRegressor

FEATURES = ('time_hours', 'age_years', 'weight_kg')
TARGET = 'caffeine_mg_l'
SEED = 42

def train_compare(path, output):
    with open(path, encoding='utf-8-sig', newline='') as f:
        rows = [r for r in csv.DictReader(f) if float(r['time_hours'])>0 and r[TARGET].strip()]
    rows.sort(key=lambda r: (r['subject_id'],float(r['time_hours'])))
    groups=np.array([r['subject_id'] for r in rows])
    x=np.array([[float(r[k]) for k in FEATURES] for r in rows])
    y=np.array([float(r[TARGET]) for r in rows])
    assert len({(g,t) for g,t in zip(groups,x[:,0])})==len(rows), 'Duplicate subject and time'
    assert np.isfinite(x).all() and np.isfinite(y).all() and (x>0).all() and (y>0).all()
    people=np.unique(groups)
    assert len(people)>=4
    rng=np.random.default_rng(SEED)
    held=rng.choice(people,size=3,replace=False)
    test=np.flatnonzero(np.isin(groups,held))
    pool=np.flatnonzero(~np.isin(groups,held))
    train=np.sort(rng.choice(pool,size=30,replace=False))
    assert len(train)==30 and not set(groups[train]) & set(groups[test])
    models={
        'Ridge': make_pipeline(StandardScaler(), Ridge(alpha=10)),
        'Decision tree': DecisionTreeRegressor(max_depth=3,min_samples_leaf=4,random_state=SEED),
        'Random forest': RandomForestRegressor(n_estimators=128,max_depth=3,min_samples_leaf=4,random_state=SEED,n_jobs=1),
    }
    out=Path(output)
    out.mkdir(parents=True,exist_ok=False)
    files={'Ridge':'ridge.joblib','Decision tree':'tree.joblib','Random forest':'forest.joblib'}
    stats=[]; by_case=[]
    def score(name, p, tr_mae=None):
        clean=np.maximum(0,p)
        e=clean-y[test]
        person_mae=[np.abs(e[groups[test]==g]).mean() for g in held]
        stats.append(dict(model=name, test_mae_mg_l=float(np.abs(e).mean()),
                          test_rmse_mg_l=float(np.sqrt(np.mean(e**2))),
                          mean_subject_mae_mg_l=float(np.mean(person_mae)),
                          train_mae_mg_l=tr_mae, over=int(sum(e>1e-9)),
                          under=int(sum(e< -1e-9)), exact=int(sum(np.abs(e)<=1e-9))))
        for k,g in enumerate(sorted(held),1):
            err=e[groups[test]==g]
            by_case.append(dict(model=name, held_out_case=k,n=len(err),mae_mg_l=float(np.abs(err).mean())))
    score('Training mean (baseline)',np.full(len(test),y[train].mean()),float(np.abs(y[train]-y[train].mean()).mean()))
    for name,model in models.items():
        model.fit(x[train],y[train])
        p=model.predict(x[test]); p_train=model.predict(x[train])
        f=out/files[name]
        joblib.dump({'model':model, 'features':FEATURES, 'target':TARGET,
                     'output_floor':0., 'reference_dose_mg':96.34},f)
        np.testing.assert_allclose(joblib.load(f)['model'].predict(x[test]),p,rtol=0,atol=1e-12)
        # Matched control: no profile fields, evaluated on the same rows.
        score(name,p,float(np.abs(np.maximum(0,p_train)-y[train]).mean()))
        model.fit(x[train,:1],y[train])
        score(name+' (time only)',model.predict(x[test,:1]),
              float(np.abs(np.maximum(0,model.predict(x[train,:1]))-y[train]).mean()))
    for name,data in [('comparison.csv',stats),('per_subject_errors.csv',by_case)]:
        with (out/name).open('w',newline='',encoding='utf-8') as f:
            w=csv.DictWriter(f,fieldnames=data[0].keys(),lineterminator="\n")
            w.writeheader();w.writerows(data)
    meta=dict(seed=SEED, n_valid=len(rows), n_training_pool=len(pool), n_train=len(train),
            n_people_training=len(set(groups[train])), n_test=len(test),
            n_people_test=len(held), subject_overlap=0, features=FEATURES, target=TARGET,
            reference_dose_mg=96.34, numpy=np.__version__, sklearn=sklearn.__version__)
    (out/'run_metadata.json').write_text(json.dumps(meta,indent=2)+'\n')
    print(json.dumps(meta,indent=2))
    for r in stats:
        print(f"{r['model']:<28} MAE={r['test_mae_mg_l']:.4f} RMSE={r['test_rmse_mg_l']:.4f}")
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('prepared_csv');p.add_argument('--output',required=True)
    args=p.parse_args()
    train_compare(args.prepared_csv,args.output)
