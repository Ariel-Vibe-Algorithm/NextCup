"""Build the mobile mirror without reading private files, browser data or environment settings."""
from base64 import b64encode
import json
from pathlib import Path

from demo_ui.backend import TAGS, qr_codes
from demo_ui.screen import SCRIPTS, text, font
from nextcup_curve_adapter import public_reference
from nextcup_pk import SOURCE, predict, validate_curve

PUBLIC = "https://ariel-vibe-algorithm.github.io/NextCup/app/"
TARGET = Path(__file__).resolve().parent / "docs" / "app"


def build():
    artifact = public_reference()
    validate_curve(artifact)
    public = {"tags": TAGS, "origin": PUBLIC, "illustration": text("latte.svg"),
              "curve": {"samples": artifact["times_min"], "source": SOURCE,
                        "values": [round(predict(artifact, m), 7) for m in range(10, 721)]}}
    data = json.dumps(public, ensure_ascii=False, separators=(",", ":"))
    codes = json.dumps(qr_codes(PUBLIC), separators=(",", ":"))
    scripts = "\n".join(text(file) for file in (*SCRIPTS, "pages.js"))
    scripts += f"\nrunPages({data},{codes})"
    if "</script" in scripts.lower():
        raise ValueError("Unsafe script boundary")
    css = font("heebo") + font("manrope") + text("style.css")
    licenses = "\n".join(text(f"fonts/{name}-LICENSE.txt") for name in ("heebo","manrope"))
    icon = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <rect width="64" height="64" rx="15" fill="#145d46"/>
    <path fill="#f1f8ec" d="M11 23H46V33A17.5 17.5 0 0 1 11 33Z"/>
    <path fill="none" stroke="#f1f8ec" stroke-width="4" d="M44 26Q56 23 55 32Q53 40 44 39M23 18Q19 14 24 9M34 18Q30 14 35 9"/>
    <path stroke="#145d46" stroke-width="3" fill="none" d="M18 34h6l3-5 5 11 3-6h5"/></svg>"""
    encoded = b64encode(icon.encode()).decode()
    page = f"""<!doctype html>
<html lang="he" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f7f8f5"><meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="NextCup">
<meta name="description" content="תכנון הפסקת קפה לפי היומן שלך, עם עקומת קפאין קבוצתית וקליטת ספלים דרך NFC.">
<link rel="icon" href="data:image/svg+xml;base64,{encoded}">
<title>NextCup · היום שלי</title>
<style>html,body{{margin:0;background:#f7f8f5}}body{{padding-top:env(safe-area-inset-top)}}{css}</style>
</head><body>
<div id="nc" dir="rtl" lang="he"><noscript>כדי להפעיל את NextCup יש לאפשר JavaScript בדפדפן.</noscript></div>
<script type="module">
{scripts}
</script>
<template id="font-licenses">{licenses}</template></body></html>
"""
    TARGET.mkdir(exist_ok=True, parents=True)
    (TARGET / "index.html").write_text(page, encoding="utf-8", newline="\n")
    print(f"Generated {len(page.encode())} bytes for {PUBLIC}")


if __name__ == "__main__":
    build()
