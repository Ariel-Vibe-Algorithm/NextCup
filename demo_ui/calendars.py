"""Reduce imports to local anonymous appointments. No calendar writes."""
from datetime import datetime, timedelta
from hashlib import sha256
from zoneinfo import ZoneInfo

from icalendar import Calendar

ZONE = ZoneInfo("Asia/Jerusalem")


def _local(dt):
    return dt.astimezone(ZONE) if dt.tzinfo else dt.replace(tzinfo=ZONE)


def _event(uid, start, end, midnight):
    start, end = _local(start), _local(end)
    if end <= midnight or start >= midnight + timedelta(days=1) or end <= start:
        return None
    return {"id": sha256(str(uid).encode()).hexdigest()[:20],
            "start": max(0, int((start - midnight).total_seconds() // 60)),
            "end": min(2880, int((end - midnight).total_seconds() // 60)), "priority": 1}


def import_day(data, midnight):
    appointments = {}
    if data["source"] == "ics":
        if len(data["text"]) > 512_000:
            raise ValueError("size")
        calendar = Calendar.from_ical(data["text"])
        for item in calendar.walk("VEVENT"):
            if item.get("STATUS") == "CANCELLED" or item.get("TRANSP") == "TRANSPARENT":
                continue
            if "RRULE" in item or "RECURRENCE-ID" in item:
                raise ValueError("Export single events")
            if isinstance(item.start, datetime):
                event = _event(item.get("UID", item.start), item.start, item.end, midnight)
                if event:
                    appointments[event["id"]] = event
    else:
        for item in data["items"]:
            if item.get("status") == "cancelled" or item.get("transparency") == "transparent":
                continue
            if "dateTime" not in item["start"] or "dateTime" not in item["end"]:
                continue
            event = _event(item["id"], datetime.fromisoformat(item["start"]["dateTime"]),
                           datetime.fromisoformat(item["end"]["dateTime"]), midnight)
            if event:
                appointments[event["id"]] = event
    return sorted(appointments.values(), key=lambda item: item["start"])[:100]
