"""Prepare local Tosri inputs without redistributing participant measurements."""
import argparse
import csv
from collections import defaultdict
from math import isfinite
from pathlib import Path
import re

MINUTES = (10, 20, 30, 40, 60, 90, 120, 240, 480, 720)
EXPECTED_IDS = set(range(1, 13)) - {3}


def subject_id(value):
    match = re.fullmatch(r"(?i)(?:TOSRI[-_])?0*([1-9][0-9]*)", value.strip())
    if not match:
        raise ValueError(f"Unrecognized Tosri participant ID: {value!r}")
    return int(match[1])


def positive(value):
    number = float(value)
    if not isfinite(number) or number <= 0:
        raise ValueError(f"Expected a positive finite value, got {value!r}")
    return number


def load_demographics(filename):
    rows = {}
    with Path(filename).open(newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        required = {"subject_id", "height_m"}
        if not required.issubset(reader.fieldnames or []):
            raise ValueError(f"Demographics CSV requires {sorted(required)}")
        for r in reader:
            person = subject_id(r["subject_id"])
            if person in rows:
                raise ValueError(f"Duplicate demographics for subject {person}")
            height = positive(r["height_m"])
            if not 1 <= height <= 2.5:
                raise ValueError("Height must be in metres")
            rows[person] = (height, r.get("age_years"), r.get("weight_kg"))
    if set(rows) != EXPECTED_IDS:
        raise ValueError(f"Expected Table 2 Tosri participants {sorted(EXPECTED_IDS)}")
    return rows


def prepare(filename, demographics):
    records, found = [], defaultdict(set)
    skipped = 0
    with Path(filename).open(newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        fields = set(reader.fieldnames or [])
        minute_schema = {"time_min", "plasma_caffeine_mg_per_l", "below_lloq"}
        hour_schema = {"time_h", "caffeine_mg_L", "qualifier", "route", "matrix"}
        if minute_schema <= fields:
            minutes = True
        elif hour_schema <= fields:
            minutes = False
        else:
            raise ValueError("Expected the NextCup Tosri minutes or individual_plasma_tosri hours schema")
        if not {"subject_id", "dose_mg"} <= fields:
            raise ValueError("Tosri input needs subject_id and dose_mg")
        for line, r in enumerate(reader, 2):
            if not minutes and (r["route"] != "oral" or r["matrix"] != "plasma"):
                raise ValueError(f"Expected oral plasma data on line {line}")
            if minutes:
                flag = r["below_lloq"].strip()
                if flag not in {"0", "1"}:
                    raise ValueError(f"Invalid below_lloq flag on line {line}")
                below = flag == "1"
            else:
                flag = r["qualifier"].strip()
                if flag not in {"reported", "below_lloq"}:
                    raise ValueError(f"Invalid qualifier on line {line}")
                below = flag == "below_lloq"
            if below:
                skipped += 1
                continue
            person = subject_id(r["subject_id"])
            if person not in demographics or abs(positive(r["dose_mg"]) - 96.34) > 0.005:
                raise ValueError(f"Wrong participant or dose on line {line}")
            raw_min = positive(r["time_min"] if minutes else r["time_h"]) * (1 if minutes else 60)
            t = min(MINUTES, key=lambda candidate: abs(candidate-raw_min))
            if abs(t - raw_min) > (0.001 if minutes else 0.21) or t in found[person]:
                raise ValueError(f"Unexpected or duplicate time on line {line}")
            found[person].add(t)
            concentration = positive(r["plasma_caffeine_mg_per_l"] if minutes else r["caffeine_mg_L"])
            height, table_age, table_weight = demographics[person]
            person_data = []
            for field, value in (("age_years", table_age), ("weight_kg", table_weight)):
                original = r.get(field)
                if original and value and abs(positive(original) - positive(value)) > .001:
                    raise ValueError(f"Conflicting {field} for subject {person}")
                person_data.append(positive(original or value or "nan"))
            age, weight = person_data
            records.append((person, t / 60, concentration, weight, height, age))
    if set(found) != EXPECTED_IDS or any(ts != set(MINUTES) for ts in found.values()):
        raise ValueError("Expected all ten measurement times for each of the eleven Tosri participants")
    return sorted(records), skipped


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("raw_csv", help="Existing local Tosri CSV; either supported schema")
    parser.add_argument("--demographics", required=True, help="Local Table 2 CSV: subject_id,height_m,age_years,weight_kg")
    parser.add_argument("--output", required=True, help="New local output CSV; never overwritten")
    args = parser.parse_args()
    records, skipped = prepare(args.raw_csv, load_demographics(args.demographics))
    with Path(args.output).open("x", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(("subject_id", "time_hours", "caffeine_mg_l", "weight_kg", "height_m", "age_years"))
        writer.writerows(records)
    print(f"Wrote {len(records)} quantified measurements from {len(EXPECTED_IDS)} people; skipped {skipped} below LLOQ.")


if __name__ == "__main__":
    main()
