"""Read the local model once per rerun. The public UI uses minutes."""
import json
from pathlib import Path

from nextcup_pk import SOURCE, predict, validate_curve

MODEL_PATH = Path(__file__).with_name("caffeine_model.json")


def load_model(path=MODEL_PATH):
    artifact = json.loads(Path(path).read_text(encoding="utf-8"))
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
