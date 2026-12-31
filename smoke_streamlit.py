"""Test the actual entry point and the marker sent to Vega-Lite."""
import json
from math import isclose
from pathlib import Path
from unittest.mock import patch

import pyarrow as pa
from streamlit.testing.v1 import AppTest

from nextcup_curve_adapter import MODEL_PATH, load_model, predict_minutes

model = load_model()
# AppTest's mock runtime doesn't render custom components. The interactive
# day view is covered by the browser suite in tests/ui.
at = AppTest.from_file("app.py", default_timeout=60)
at.switch_page("pages/02_Caffeine_Curve.py").run()
assert not at.exception, at.exception
assert "קפאין" in at.title[0].value and len(at.slider) == 1
assert not at.number_input and not at.text_input
slider = at.slider[0]
assert (slider.min, slider.max, slider.value, slider.step) == (10, 720, 60, 1)
assert isclose(predict_minutes(model, 60), 2.082280909090909, rel_tol=0, abs_tol=1e-6)
assert at.metric[0].value == "2.08 mg/L"

for minutes in (10, 35, 60, 240, 720):
    at.slider[0].set_value(minutes).run()
    assert not at.exception, at.exception
    expected = predict_minutes(model, minutes)
    assert at.metric[0].value == f"{expected:.2f} mg/L"
    if minutes == 240:
        assert at.metric[0].value == "1.27 mg/L"
    chart = at.get("arrow_vega_lite_chart")[0].proto
    layers = json.loads(chart.spec)["layer"]
    marker = next(layer for layer in layers if layer["mark"]["type"] == "circle")
    data = next(d for d in chart.datasets if d.name == marker["data"]["name"])
    point, = pa.ipc.open_stream(data.data.data).read_all().to_pylist()
    assert point["minutes"] == minutes and isclose(point["concentration"], expected)
    print(minutes, at.metric[0].value, "marker OK")

# Never rename or overwrite the real model to test failure modes.
read_text = Path.read_text
exists = Path.exists
for fault in (None, "{", "{}", json.dumps(dict(model["artifact"], units="ng/mL"))):
    def read_for_test(path, *args, **kwargs):
        if path != MODEL_PATH:
            return read_text(path, *args, **kwargs)
        if fault is None:
            raise FileNotFoundError
        return fault

    with patch.object(Path, "read_text", read_for_test), patch.object(
            Path, "exists", lambda path: path == MODEL_PATH or exists(path)):
        at.run()
        assert not at.exception and not at.metric and not at.get("arrow_vega_lite_chart")
        assert at.info if fault is None else at.error
at.run()
assert at.metric and not at.exception
print("Missing and corrupt models handled, recovery OK")
