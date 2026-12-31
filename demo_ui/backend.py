"""Bridge the minute-based day view to the timezone-aware planner contract."""
from base64 import b64encode
from datetime import datetime, time, timedelta
from io import BytesIO
from urllib.parse import urlsplit
import os

import qrcode
from nextcup_curve_adapter import predict_minutes
from nextcup_pk import DOSE
from .calendars import import_day, ZONE
from .planning import read_curve

try:
    from nextcup_demo.planner import plan_day
except ModuleNotFoundError as exc:
    if exc.name not in ("nextcup_demo", "nextcup_demo.planner"):
        raise
    from .planning import plan_day

TAGS = {"m7p2kx9": "אלי", "q4z8wb3": "זכר"}
DEMO = datetime(2027, 1, 6, 14, tzinfo=ZONE)


def reference():
    model, error = read_curve()
    if error:
        return {"error": error}
    return {"samples": model["artifact"]["times_min"], "source": model["source"],
            "values": [round(predict_minutes(model, m), 7) for m in range(10, 721)]}


def qr_codes(origin):
    parsed = urlsplit(origin)
    if parsed.scheme not in ("http", "https") or not parsed.hostname or len(origin) > 300:
        raise ValueError("origin")
    codes = {}
    for key in TAGS:
        link = origin.rstrip("/") + "/?cup=" + key
        png = BytesIO()
        qrcode.make(link, box_size=5).save(png, format="PNG")
        codes[key] = {"url": link, "image": b64encode(png.getvalue()).decode()}
    return codes


def config():
    now = datetime.now(ZONE)
    return {"day": now.date().isoformat(), "minute": now.hour * 60 + now.minute,
            "tags": TAGS, "google": os.getenv("NEXTCUP_GOOGLE_CLIENT_ID", ""),
            "origin": os.getenv("NEXTCUP_PUBLIC_URL", ""), "curve": reference()}


def respond(payload):
    clock = datetime.now(ZONE) if payload.get("live") else DEMO
    midnight = datetime.combine(clock.date(), time(), ZONE)

    def stamp(value):
        if type(value) is not int or not 0 <= value <= 2880:
            raise ValueError("minute")
        return (midnight + timedelta(minutes=value)).isoformat()

    if "calendar" in payload:
        return {"events": import_day(payload["calendar"], midnight)}
    if "qr" in payload:
        return {"qr": qr_codes(payload["qr"])}
    day = payload["state"]
    events = [{"id": e["id"], "priority": int(e["priority"]),
               "start": stamp(e["start"]), "end": stamp(e["end"])} for e in day["events"]]
    logs = [{**l, "at": stamp(l["at"])} for l in day["logs"]]
    bedtime = day["bed"]
    if bedtime < 720:
        bedtime += 1440
    req = {"schema": "nextcup-demo-v1", "timezone": ZONE.key, "now": stamp(day["now"]),
           "mode": day["mode"], "events": events, "bedtime": stamp(bedtime),
           "last_allowed": stamp(day["limit"]) if day["limit"] is not None else None,
           "logs": logs, "candidate_mg": day.get("dose", DOSE), "skipped": day["skip"]}
    plan = plan_day(req)
    for key in ("from", "to"):
        if plan[key]:
            dt = datetime.fromisoformat(plan[key]).astimezone(ZONE)
            plan[key] = (dt - midnight) // timedelta(minutes=1)
    return {"plan": plan}


def reply(payload):
    if not payload or not isinstance(payload, dict):
        return {}
    try:
        if "state" in payload:
            state = payload["state"]
            if len(state["events"]) > 150 or len(state["logs"]) > 300:
                raise ValueError("day limits")
        answer = respond(payload)
    except Exception:
        # Do not echo private calendar text or a traceback on a projected screen.
        answer = {"error": ("הייבוא נכשל. יש לבחור קובץ ICS תקין עם אירועים בודדים ועד 500KB."
                            if "calendar" in payload else "משהו השתבש. כדאי לבדוק את השעות ולנסות שוב.")}
    return {**answer, "id": payload.get("id")}
