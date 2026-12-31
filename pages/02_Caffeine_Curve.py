"""Show the empirical plasma caffeine reference curve for the study dose."""
import altair as alt
import pandas as pd
import streamlit as st

from nextcup_curve_adapter import load_model, predict_minutes

st.set_page_config(page_title="NextCup | עקומת קפאין", page_icon="☕")
st.markdown("""
<style>
.stMainBlockContainer {max-width: 850px; padding-top: 2.8rem}
.stMarkdown, h1, h2, h3, p, summary {direction: rtl; text-align: right}
[data-testid="stMetricValue"], [data-testid="stMetricValue"] * {
  direction: ltr !important; unicode-bidi: isolate; text-align: right; color: #165941
}
[data-testid="stSlider"] label, [data-testid="stMetricLabel"] {width: 100%; justify-content: flex-end}
[data-testid="stMetric"] {padding: .7rem 1.2rem; background: #edf5ef; border-radius: 14px}
</style>""", unsafe_allow_html=True)
st.markdown("[חזרה ל־NextCup](/)  ·  מחקר הקפאין של Tosri")
st.title("איך משתנה ריכוז הקפאין אחרי כוס קפה?")
st.write("עקומת ייחוס לריכוז הקפאין בפלזמה לאורך זמן. זהו ממוצע קבוצתי לצורכי לימוד, ואינו מדידה אישית או ייעוץ רפואי.")

try:
    model = load_model()
except FileNotFoundError:
    st.info("קובץ העקומה חסר. יש להציב את caffeine_model.json ליד app.py לפי README_NEXTCUP_INTEGRATION.md.")
    st.stop()
except (OSError, ValueError, TypeError, OverflowError):
    st.error("קובץ העקומה פגום או אינו מתאים למחקר. הוראות ההחלפה נמצאות ב־README_NEXTCUP_INTEGRATION.md.")
    st.stop()

artifact = model["artifact"]
times = artifact["times_min"]
st.caption(
    f"במחקר נבדקו {model['people']} גברים אחרי מנה אחת של {model['nominal_dose_mg']:.2f} מ״ג קפאין בממוצע. "
    "המדידות נעשו בין 10 דקות ל־12 שעות. אין כאן אומדן למנות אחרות."
)
minutes = st.slider("זמן מאז השתייה (דקות)", int(times[0]), int(times[-1]), 60, step=1)
estimate = predict_minutes(model, minutes)
st.metric(f"ריכוז משוער בפלזמה אחרי {minutes} דקות", f"{estimate:.2f} mg/L")

curve = pd.DataFrame({"minutes": times, "concentration": artifact["concentrations"]})
selected = pd.DataFrame({"minutes": [minutes], "concentration": [estimate]})
x = alt.X("minutes:Q", title="זמן מאז השתייה (דקות)",
          scale=alt.Scale(domain=[times[0], times[-1]], nice=False),
          axis=alt.Axis(values=[10, 120, 240, 360, 480, 600, 720]))
y = alt.Y("concentration:Q", title="ריכוז קפאין בפלזמה (mg/L)")
line = alt.Chart(curve).mark_line(color="#236C55", strokeWidth=3, point=True).encode(x=x, y=y)
marker = alt.Chart(selected).mark_circle(
    color="#A54B1F", size=165, stroke="white", strokeWidth=1.5, opacity=1
).encode(x=x, y=y, tooltip=[
    alt.Tooltip("minutes:Q", title="דקות"),
    alt.Tooltip("concentration:Q", title="mg/L", format=".2f"),
])
st.altair_chart((line + marker).properties(height=280), width="stretch")
st.caption("הנקודה הכתומה מציינת את הזמן שבחרתם. בין זמני המדידה השתמשנו בקו ישר. הדיוק בין הנקודות לא נבדק.")

with st.expander("איך בנינו ובדקנו את העקומה?"):
    st.write(
        "בכל אחד מעשרת זמני המדידה חישבנו ממוצע. להערכת השגיאה השארנו בכל סבב אדם אחד בחוץ, "
        "חישבנו את הממוצעים על עשרת האחרים והשווינו למדידות שלו. "
        "הגרף מציג את העקומה השמורה שחושבה על כל 110 המדידות הכמותיות."
    )
    st.markdown(f"[Tosri 2009, טבלה 12B]({model['source']})")
