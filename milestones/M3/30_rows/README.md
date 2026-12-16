# NextCup M3: three regressors trained on the same 30 random rows

Start with `results/comparison.csv` (model comparison).
The run can also generate local per-subject aggregate errors; those are not versioned.

## Run already performed
- Tosri: 110 quantified caffeine-in-plasma records, 11 people, a single oral
  serving (reported mean ≈96.34 mg), and 10–720 minutes after intake.
- Held out 3 whole participants first, then uniformly sampled 30 rows without
  replacement from the other 8 (80 available rows). The 30 test measurements are
  all observations from the 3 held-out participants. No subject overlap. Seed 42.
- Fixed settings, no tuning on test: Ridge (alpha 10), decision tree (depth 3,
  leaf minimum 4), random forest (128 trees, depth 3, leaf minimum 4).
- Inputs: hours since intake, age, weight. Blood measurements are labels only.
  Each model was also compared with its time-only version on the same split.
  All outputs use a zero floor and are compared in mg/L.

| Model with age and weight | Test MAE (mg/L) | Test RMSE (mg/L) |
|---|---:|---:|
| Ridge | 0.3319 | 0.4554 |
| Decision tree | 0.3891 | 0.5039 |
| Random forest | 0.3214 | 0.4281 |

The time-only forest actually does better on this split, MAE 0.3165. Age and
weight failed to improve the MAE of any of the three models in this check.
With only three test people and one split, this does not choose a deployment
model. The existing Streamlit reference curve was not changed.

## Reproduce locally
Get the team's local Tosri exports. The original source is
https://archive.lib.cmu.ac.th/full/T/2009/phar0209nt_ch3.pdf
(Table 12B concentrations, Table 2 demographics; consult the preparation script
for accepted input headers). Run the commands below from this directory. Use the team-approved copies of those two CSVs.
The ZIP does not redistribute participant measurements or fitted binary files.
```sh
python -m pip install -r requirements.txt
python ../../../experiments/m3_pk/prepare_tosri.py /path/to/individual_plasma_tosri.csv --demographics /path/to/tosri_table2_demographics.csv --output prepared.csv
python train_compare.py prepared.csv --output run_local
```
Use a new output directory (the script refuses to overwrite). The run writes
three fitted joblib files for the time+profile models, the comparison, and
metadata. The script reloads its own files and verifies prediction parity.
Load only artifacts you trust; joblib is not a safe format for untrusted files.
Two runs on the team's input yielded identical comparison and metadata files.
