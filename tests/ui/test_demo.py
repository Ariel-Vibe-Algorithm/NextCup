"""Run with python -m unittest discover -s tests/ui -v."""
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

from demo_ui.backend import reply, respond, reference, qr_codes
from demo_ui.calendars import import_day, ZONE
from nextcup_curve_adapter import MODEL_PATH, load_model, predict_minutes

MIDNIGHT = datetime(2027, 1, 6, tzinfo=ZONE)


def event(key="e2", start=900, end=930, priority=3):
    return dict(id=key, start=start, end=end, priority=priority)


def coffee(at=865, dose=96.34, key="c1"):
    return dict(id=key, at=at, mg=dose, source="nfc")


def plan(**values):
    state = dict(now=840, mode="focus", bed=0, limit=1020, skip=False, logs=[],
                 events=[event("e1", 880, 895, 1), event()])
    state.update(values)
    return respond(dict(state=state))["plan"]


class DemoTest(unittest.TestCase):
    def test_window(self):
        first = plan()
        self.assertEqual((first["from"], first["to"], first["event_id"]), (860, 870, "e2"))
        self.assertEqual(plan(events=[event(start=960, end=990)], now=867)["from"], 920)

    def test_live_story(self):
        for start, minutes, expected in ((900, 35, 2.26), (960, 95, 1.83)):
            p = plan(events=[event(start=start, end=start+30)], logs=[coffee(), coffee()], now=867)
            self.assertEqual(p["status"], "logged")
            self.assertIsNone(p["from"])
            self.assertEqual(len(p["estimates"]), 1)
            value = p["estimates"][0]
            self.assertEqual(value["minutes"], minutes)
            self.assertAlmostEqual(value["mg_l"], expected, places=2)

    def test_table(self):
        curve = reference()["values"]
        for minute, expected in [(10,1.18), (35,2.26), (60,2.08), (95,1.83),
                                 (240,1.27), (480,.73), (720,.42)]:
            self.assertEqual(round(curve[minute-10], 2), expected)

    def test_constraints(self):
        self.assertEqual(plan(events=[])["reason"], "no_events")
        self.assertEqual(plan(skip=True)["reason"], "skipped")
        self.assertEqual(plan(now=871)["reason"], "past")
        self.assertEqual(plan(limit=855)["reason"], "user_limit")
        self.assertEqual(plan(bed=860)["reason"], "user_limit")
        self.assertEqual(plan(limit=865)["to"], 865)
        self.assertEqual(plan(events=[event(),event("block",852,872,1)])["reason"], "busy")
        self.assertEqual(plan(events=[event(),event("block",852,866,1)])["from"], 866)

    def test_modes(self):
        events = [event("a", 900, 920, 1),event("b", 905, 930, 1),
                  event("c", 1020, 1040, 3)]
        self.assertEqual(plan(events=events)["event_id"], "c")
        self.assertEqual(plan(events=events, mode="sleep_first")["from"], 860)
        balance = plan(events=events, mode="balance")
        self.assertEqual((balance["from"], balance["to"]), (865,870))

    def test_midnight(self):
        late = plan(events=[event(start=1460, end=1480)], bed=0, limit=None)
        self.assertEqual((late["from"],late["to"]),(1420,1430))

    def test_no_extrapolation(self):
        for logs in ([coffee(at=899)], [coffee(at=100)], [coffee(dose=60)],
                     [coffee(),coffee(868,96.34,"c2")]):
            self.assertFalse(plan(logs=logs,now=899,events=[event()])["estimates"])

    def test_missing_model(self):
        for fault in (FileNotFoundError, ValueError):
            with patch("demo_ui.planning.load_model", side_effect=fault):
                self.assertIn("error", reference())
                self.assertEqual(plan()["basis"], "unavailable")
                self.assertEqual(plan()["from"],860)

    def test_cloud_without_local_file(self):
        with patch("nextcup_curve_adapter.MODEL_PATH", Path("unused-m3-fixture.json")):
            public = load_model()
            self.assertEqual(round(predict_minutes(public, 35), 2), 2.26)
            self.assertEqual(round(predict_minutes(public, 95), 2), 1.83)
        if MODEL_PATH.exists():
            precise = load_model(MODEL_PATH)
            for n in range(10, 721):
                self.assertLess(abs(predict_minutes(precise, n) - predict_minutes(public, n)), 0.000001)

    def test_qr(self):
        links = qr_codes("https://example.org/")
        self.assertEqual(len(set(x["url"] for x in links.values())),2)
        for item in links.values():
            self.assertTrue(item["url"].startswith("https://example.org/?cup="))
            self.assertTrue(item["image"].startswith("iVBOR"))

    def test_ics(self):
        text = Path("docs/demo-app/demo.ics").read_text()
        rows = import_day({"source":"ics","text":text},MIDNIGHT)
        self.assertEqual([r["start"] for r in rows], [880,900])
        self.assertNotIn("Presentation", str(rows))
        self.assertIn("error", reply({"calendar":{"source":"ics","text":"broken"}}))

    def test_read_only_refresh(self):
        raw = dict(id="private", start={"dateTime":"2027-01-06T13:00:00+00:00"},
                   end={"dateTime":"2027-01-06T13:30:00+00:00"})
        items = [raw,raw,dict(raw,status="cancelled",id="other"),
                 dict(raw,start={"date":"2027-01-06"}),dict(raw,transparency="transparent")]
        def read():
            rows = import_day({"source":"google","items":items},MIDNIGHT)
            self.assertEqual(len(rows),1)
            return rows[0]
        first = read()
        raw.update(start={"dateTime":"2027-01-06T16:00:00+02:00"},
                   end={"dateTime":"2027-01-06T16:30:00+02:00"})
        moved = read()
        self.assertEqual(first["id"],moved["id"])
        self.assertNotIn("private",str(first))
        self.assertEqual(moved["start"]-first["start"],60)
        raw["status"]="cancelled"
        self.assertFalse(import_day({"source":"google","items":items},MIDNIGHT))
