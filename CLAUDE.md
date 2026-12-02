# NextCup · Context for Claude

NextCup is an Ariel University Vibe Coding project. M2 describes when adults reported the next caffeinated coffee in NHANES 2017–2018. M3 will predict the same outcome after a user logs a coffee.

- The production entry point is `streamlit run app.py`. It reads `data/next_coffee_events.csv` through `analysis.py`.
- `README.md` (Hebrew) is the project spec. `artifact/nextcup.html` is the M1 web app and still describes all caffeinated drinks.
- Keep the interface in Hebrew and repository code in English. Keep raw downloads out of Git. Not medical advice: say so wherever we show predictions about the body. After dashboard edits, verify that the requirements install cleanly, that both charts and the filters work, and that the README screenshot is current.

## What M2 learned from the CSV

These facts were re-derived from `data/next_coffee_events.csv` on official `main` 63b8541. To recheck them, load the CSV with pandas. No raw file is needed.

- **Size.** 5,623 rows × 18 columns. 2,704 adult participants and 4,443 participant-days. 1,739 people have both recalls (recall 1: 2,967 rows, recall 2: 2,656).
- **Unit of observation.** One row is one coffee event: a reported minute with at least one USDA 7302 coffee item of ≥10 mg caffeine. Eligible beverage items logged in the same minute are summed into one row (148 rows merge 2 items, 2 rows merge 3). The key `(person_id, recall_day, minute_of_day)` is unique. There are no duplicate rows and no duplicate keys.
- **Target.** `has_next_coffee` is 1 if the same person reported another coffee minute later on the same recall day, before midnight. Counts: 0 = 4,443 (79.01%), 1 = 1,180 (20.99%). `minutes_to_next_coffee` is a conditional regression target that exists only on positive rows. It ranges from 10 to 1,315 minutes with a median of 300.
- **Key columns by role.**
  - Group ID: `person_id`, the NHANES SEQN. Split, cross-validate and tune by this ID so that both recalls of a person stay in one fold.
  - Not inputs: `recall_day`, `split`, `clock_time` (a display copy of `minute_of_day`) and `high_dose_flag` (QC).
  - Description and per-group checks only: `age_years` (18–80, where 80 means 80+) and `sex`.
  - Inputs: `analysis.FEATURES` (see below).
  - `split` holds 2,175 train people (4,501 rows) and 529 test people (1,122 rows), with no overlap.
- **Missing values.** Only the two gap columns have missing values, 4,443 each, which is exactly one per participant-day. `minutes_since_prior_coffee` is missing only on the first coffee of the day, the same rows where `prior_coffee_events == 0`. `minutes_to_next_coffee` is missing only on the last coffee of the day, the same rows where `has_next_coffee == 0`. Both gaps match recomputed differences of `minute_of_day` within the day, and every gap is > 0. These values are missing by design and are not imputed.
- **High caffeine kept.** 26 events have `event_caffeine_mg ≥ 1000`, which is exactly the set with `high_dose_flag == 1`. The maximum is 5,040 mg, all of it from coffee. We keep the reported amounts and test sensitivity in M3. The minimum `coffee_mg` is 11. 91.84% of events fall on :00 or :30, so report times as ranges, not minutes.
- **Redundant feature pairs** (feature vs feature, not vs target): `coffee_mg`~`event_caffeine_mg` 0.999, `prior_coffee_events`~`prior_caffeine_events` 0.907, and amount vs cumulative ≈0.83. In M3, keep one of each pair unless the other one helps inside the training folds.
- **M2 baseline.** The majority class is 0 ("no more coffee today"). Over all 5,623 M2 events it is **79.01%**. This is the rubric's baseline number. A separate held-out reference fits the constant on train and scores it on test. It gives 78.07% accuracy on 1,122 test events, and positive recall is 0. For timing, a constant 300-minute median gives an MAE of 184.48 minutes on the 246 positive test events. Report minority-class recall and precision next to accuracy.
- **Descriptive signal.** 22.3% of coffees at 06:00–09:59 are followed by another coffee, vs 14.8% at 14:00–17:59. These numbers are unweighted and depend on how much time is left before midnight.

## Leakage and the model input

- **The waiting minutes leak through their availability.** `minutes_to_next_coffee` exists only when a later coffee happened. Its "is available" (notna) flag equals `has_next_coffee` on all 5,623 rows, so r = 1.0. A plain Pearson table hides this: on the rows where the value exists, the target is constant at 1, so the correlation comes out NaN. The value is also a future quantity.
- **Decision.** Exclude `minutes_to_next_coffee`, its missingness flag, and anything computed from later events (remaining coffees, end-of-day totals, last-of-day markers). Labels, IDs, `recall_day`, `split` and `high_dose_flag` also never enter the model.
- **Model input.** Use only what is known when the coffee is logged. `analysis.FEATURES` has 8 columns: `minute_of_day`, `weekday`, `coffee_mg`, `event_caffeine_mg`, `day_caffeine_mg_to_now` (cumulative up to and including now), `prior_coffee_events`, `prior_caffeine_events` and `minutes_since_prior_coffee`. `data/build_next_coffee.py` builds all of them with `cumcount`, `cumsum` and `diff` over minutes sorted within the day. None of them is a label, ID or future value.
- **`minutes_since_prior_coffee` is not leakage.** It comes from the earlier coffee. Its missingness marks the first coffee of the day, with r = −0.018 vs the target.
- **No model input clears the 0.9 bar.** The highest |r| of any FEATURES column vs the target is 0.27 (`minutes_since_prior_coffee`, computed on its 1,180 non-missing rows), followed by −0.13 for `minute_of_day`.
- **Coffee-only scope** (team decision, Nov 2026). Coffee is about half of caffeinated drinks but about 70% of the caffeine, and the app will log coffee only. `event_caffeine_mg`, `day_caffeine_mg_to_now` and `prior_caffeine_events` need non-coffee drinks, so the M3 model for the app uses the other five features. The all-caffeine columns stay for analysis. The older all-caffeine EDA is in git history (commit c8f2e51).
- **M3, not M2.** The next-day experiment (using one recall day to predict behaviour on another day) is deferred to M3. Use the fixed test split once, for final reporting only.

## Reproducing the notebook

`requirements-notebook.txt` declares `nbconvert`, so a fresh venv can run the notebook headless from the repo root:

```
python -m pip install -r requirements-notebook.txt
python -m nbconvert --to notebook --execute --inplace --ExecutePreprocessor.timeout=180 notebooks/eda.ipynb
```

The notebook loads events from the tracked CSV through `analysis.load_events()` and checks their provenance against the tracked `data/data_quality.json`. It needs no `data/raw/` files.

## Sleep and alertness

The survey's sleep variables describe usual habits. The next-coffee dataset has no same-night sleep outcome and no post-dose alertness labels. Keep three things apart: a prediction of drinking behaviour, sleep evidence from published studies, and what actually happens to an individual.

## Caffeine PK signal notebook (side study, not M2/M3)

`notebooks/caffeine_pk_signal.ipynb` and `docs/caffeine_pk_signal.md` test whether plasma caffeine can be predicted from time since an oral dose, and whether weight or age helps for a new person. The data lives in `data/raw/caffeine_pk/` (gitignored; unzip `NextCup_Caffeine_PK_Claude_Pack.zip` there). Some sources have no explicit license, so never commit them. Changing the product target or wiring this into the app is a team decision.

- **Field types.** Main sample Tosri2009: `subject_id` int (group key, never an input), `age_years` int, `weight_kg` float, `time_min` int, `dose_mg` float, `plasma_caffeine_mg_per_l` float (target, mg/L), `below_lloq` 0/1, `lloq_mg_per_l` 0.10. `sex`, `route`, `formulation` and `dose_mg` are constant (all male, oral coffee, 96.34 mg), so no dose or sex effect can be learned.
- **Missing values.** `y` is missing only on the 11 predose rows, exactly where `below_lloq == 1`. They are censored, not 0, and are excluded from MAE/RMSE. That leaves 110 quantified rows from 11 subjects, 10 per subject. Age comes from the participant rows (mean 20.45), not the thesis summary (21.09). FAIRDOM previews have unverified units, matrix and dose. Magnusson2008 has no study-day, age or weight. Kaplan1997 rows say Healy1991. Jeppesen appears twice (one study).
- **Modelling decisions.** Leave-one-subject-out, same 11 folds for every model, everything fit on training folds only, hyperparameters fixed in advance (Ridge alpha=1, 5-knot spline on log1p(hours)). Inputs: time since dose, dose, and weight/age only for the personalization test. Never use per-person half-life, Cmax, Tmax, AUC, later samples or metabolite ratios. Group curves are plausibility checks only, never training data or an external test.
- **Result.** Time-only models beat the constant (MAE 0.28 vs 0.58 mg/L, 11/11 subjects). Weight and age did not help out of fold, and no personal model met the pre-set screen (≥10% MAE gain and ≥7/11 subjects). Calibrated Bateman gives V/F ≈ 0.69 L/kg and ke ≈ 0.16/h. With the same model, the PK Tracker defaults overpredict by about 0.25 mg/L.
