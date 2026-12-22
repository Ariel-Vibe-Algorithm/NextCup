"""Run the saved caffeine reference curve. NHANES remains in legacy/app.py."""
import streamlit as st

curve = st.Page("pages/02_Caffeine_Curve.py", title="NextCup", icon="☕", default=True)
st.navigation([curve], position="hidden").run()
