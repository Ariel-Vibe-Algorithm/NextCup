"""Rebuild the local reference JSON from the same input used by the M3 notebook."""
import json
from pathlib import Path
import sys

from nextcup_pk import fit, validate_curve

sys.path.insert(0, str(Path(__file__).resolve().parent / "experiments" / "m3_pk"))
from m3_report import TIMES, load_study


def main():
    path = Path(__file__).with_name("caffeine_model.json")
    if path.exists():
        raise SystemExit("caffeine_model.json already exists. No file was changed.")
    _, values = load_study()
    rows = [(i, int(t), float(y)) for i, samples in enumerate(values)
            for t, y in zip(TIMES, samples)]
    curve = fit(rows)
    validate_curve(curve)
    with path.open("x", encoding="utf8") as out:
        json.dump(curve, out, indent=2, allow_nan=False)
    print("Saved local caffeine_model.json for 11 participants and 10 time points.")


if __name__ == "__main__":
    main()
