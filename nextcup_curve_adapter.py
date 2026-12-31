"""Read the local model once per rerun. The public UI uses minutes."""
import json
from pathlib import Path

from nextcup_pk import DOSE, MINUTES, SOURCE, predict, validate_curve

MODEL_PATH = Path(__file__).with_name("caffeine_model.json")


def public_reference():
    """M3 group means, mg/L, rounded to 6 decimals. Tosri 2009, table 12B."""
    return {"kind": "tosri_time_curve_v1", "dose_mg": DOSE, "units": "mg/L",
            "times_min": list(MINUTES), "people": 11, "source": SOURCE,
            "concentrations": [1.176510, 2.119217, 2.261474, 2.261029, 2.082281,
                               1.846931, 1.740745, 1.272715, 0.732663, 0.420657]}


def load_model(path=None):
    # Explicit inputs and corrupt local files must still fail loudly.
    if path is None and not MODEL_PATH.exists():
        artifact = public_reference()
    else:
        artifact = json.loads(Path(MODEL_PATH if path is None else path).read_text(encoding="utf-8"))
    validate_curve(artifact)
    # The original v1 JSON predates explicit source and cohort metadata.
    return {
        "artifact": artifact,
        "min_h": artifact["times_min"][0] / 60,
        "max_h": artifact["times_min"][-1] / 60,
        "nominal_dose_mg": artifact["dose_mg"],
        "people": artifact.get("people", 11),
        "version": artifact["kind"],
        "source": artifact.get("source", SOURCE),
    }


def predict_minutes(model, minutes):
    return predict(model["artifact"], minutes)


def predict_hours(model, time_hours):
    """Preserve the original interface for existing demo callers."""
    if type(time_hours) not in (float, int):
        raise ValueError("Expected a number of hours")
    return predict_minutes(model, time_hours * 60)
