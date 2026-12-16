"""Export a group-level EDA summary; do not export individual observations."""
import csv
import math
import statistics
import sys
from collections import defaultdict

def main(path):
    people = defaultdict(set)
    by_time = defaultdict(list)
    seen = set()
    with open(path, encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            t = float(row["time_hours"])
            c = float(row["caffeine_mg_l"])
            if t <= 0 or c <= 0 or not all(map(math.isfinite, (t,c))):
                raise ValueError("Expected cleaned quantified post-dose observations")
            minute = round(t * 60)
            subject = row["subject_id"]
            key = (subject, minute)
            if key in seen:
                raise ValueError("Duplicate subject/time")
            seen.add(key)
            people[subject].add(minute)
            by_time[minute].append(c)
    expected_times = {10,20,30,40,60,90,120,240,480,720}
    if len(people) != 11 or any(times != expected_times for times in people.values()):
        raise ValueError("Not the expected cleaned Tosri cohort and time schedule")
    w = csv.writer(sys.stdout, lineterminator="\n")
    w.writerow(["time_min","n_subjects","mean_plasma_caffeine_mg_l"])
    for minute, concentrations in sorted(by_time.items()):
        w.writerow([minute, len(concentrations), f"{statistics.mean(concentrations):.5f}"])

if __name__ == "__main__":
    main(sys.argv[1])
