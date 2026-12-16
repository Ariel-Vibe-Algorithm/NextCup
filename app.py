"""Compatibility entry point for the archived NHANES app until M3 lands."""
from pathlib import Path
import runpy
import sys

legacy_dir = Path(__file__).resolve().parent / "legacy"
sys.path.insert(0, str(legacy_dir))
try:
    runpy.run_path(str(legacy_dir / "app.py"), run_name="__main__")
finally:
    sys.path.remove(str(legacy_dir))
