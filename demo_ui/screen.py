"""Streamlit v2 renderer. Client state is stored per browser, never shared."""
from base64 import b64encode
from pathlib import Path

import streamlit as st

from .backend import config, reply

ROOT = Path(__file__).parent
SCRIPTS = ("icons.js", "kinetics.js", "chart.js", "calendar.js", "views.js", "dialogs.js", "client.js")


def text(filename):
    return (ROOT / filename).read_text(encoding="utf-8")


def font(name):
    data = b64encode((ROOT / "fonts" / (name + ".woff2")).read_bytes()).decode()
    return (f"@font-face{{font-family:{name};font-weight:100 900;font-display:swap;"
            f"src:url(data:font/woff2;base64,{data}) format('woff2')}}")


def render():
    st.set_page_config(page_title="NextCup | היום שלי", page_icon="☕", layout="wide",
                       initial_sidebar_state="collapsed")
    st.markdown("""<style>""" + font("heebo") + font("manrope") + """
    header[data-testid=stHeader], [data-testid=stToolbar], [data-testid=stSidebar] {display:none}
    .stMainBlockContainer{padding:0!important;max-width:none!important}
    .stApp,.stMain{background:#f7f8f5}
    .stMainBlockContainer > [data-testid=stVerticalBlock] {gap:0}
    </style>""", unsafe_allow_html=True)
    ui = st.components.v2.component(
        "nextcup_day", html='<div id="nc" dir="rtl" lang="he"></div>',
        js="\n".join(text(name) for name in SCRIPTS),
        css=text("style.css"))
    previous = st.session_state.get("nextcup", {})
    data = {**config(), "response": reply(previous.get("request")),
            "illustration": text("latte.svg")}
    ui(key="nextcup", data=data, on_request_change=lambda: None)
