"""Local implementation of the v1 contract, usable until the team planner lands."""
from datetime import datetime, timedelta

from nextcup_curve_adapter import load_model, predict_minutes
from nextcup_pk import DOSE

minute = timedelta(minutes=1)
parse = datetime.fromisoformat


def read_curve():
    try:
        return load_model(), None
    except FileNotFoundError:
        return None, "קובץ העקומה חסר. יש להציב את caffeine_model.json ליד app.py ולרענן."
    except (OSError, TypeError, ValueError, OverflowError):
        return None, "קובץ העקומה פגום. יש להחליף אותו לפי README_NEXTCUP_INTEGRATION.md ולרענן."


def _segments(start, stop, events):
    """Return runs of whole available minutes. Meetings are [start, end)."""
    segments = []
    while start <= stop:
        free = not any(parse(e["start"]) <= start < parse(e["end"]) for e in events)
        if free:
            if segments and segments[-1][1] + minute == start:
                segments[-1][1] = start
            else:
                segments.append([start, start])
        start += minute
    return segments


def plan_day(request: dict) -> dict:
    model, _ = read_curve()
    now = parse(request["now"])
    mode = request["mode"]
    limit = parse(request["bedtime"]) - minute
    if request.get("last_allowed"):
        limit = min(limit, parse(request["last_allowed"]))
    logs = list({log["id"]: log for log in request["logs"]}.values())
    dose = logs[0]["mg"] if logs else request["candidate_mg"]
    usable = model is not None and len(logs) <= 1 and dose == DOSE
    events = list({e["id"]: e for e in request["events"]}.values())
    upcoming = sorted((e for e in events if parse(e["start"]) >= now),
                      key=lambda e: (-e["priority"], parse(e["start"]), e["id"]))
    target = upcoming[0] if upcoming else None

    def result(status, reason, event=target, times=None, estimates=None):
        return {"status": status, "reason": reason, "event_id": event["id"] if event else None,
                "from": times[0].isoformat() if times else None,
                "to": times[1].isoformat() if times else None,
                "basis": "reference" if usable else "unavailable", "estimates": estimates or []}

    if logs:
        estimates = []
        if usable:
            for event in upcoming:
                elapsed = (parse(event["start"]) - parse(logs[0]["at"])) / minute
                if 10 <= elapsed <= 720:
                    estimates.append({"event_id": event["id"], "minutes": elapsed,
                                      "mg_l": predict_minutes(model, elapsed)})
        return result("logged", "already_logged", estimates=estimates)
    if request.get("skipped"):
        return result("idle", "skipped")
    if not events:
        return result("idle", "no_events")
    if not upcoming:
        return result("blocked", "past")

    # Focus never silently replaces the priority event. Balance maximizes the
    # number of simultaneous target bands. Sleep First ranks earlier runs first.
    options, reason = [], None
    for event in upcoming[:1] if mode == "focus" else upcoming:
        start = parse(event["start"])
        lo, hi = max(start - 40 * minute, now), min(start - 30 * minute, limit)
        if hi < lo:
            reason = reason or ("past" if start - 30 * minute < now else "user_limit")
            continue
        runs = _segments(lo, hi, events)
        if not runs:
            reason = reason or "busy"
        for a, b in runs:
            for i in range((b - a) // minute + 1 if mode == "balance" else 1):
                t = a + i * minute
                covered = [parse(e["start"]) for e in upcoming
                           if 30 <= (parse(e["start"]) - t) / minute <= 40]
                end = min([b] + [s - 30 * minute for s in covered]) if mode == "balance" else b
                rank = (-len(covered), -event["priority"], start, t) if mode == "balance" else (t,)
                options.append((rank, event, (t, end)))
    if not options:
        return result("blocked", reason)
    _, chosen, times = min(options, key=lambda option: option[0])
    return result("window", "target_band", chosen, times)
