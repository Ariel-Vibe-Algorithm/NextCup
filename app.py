"""NextCup day planner and the original M3 study view."""
import streamlit as st

from demo_ui.screen import render

today = st.Page(render, title="NextCup", icon="☕", default=True)
curve = st.Page("pages/02_Caffeine_Curve.py", title="NextCup | M3", icon="☕")
st.navigation([today, curve], position="hidden").run()
