"""Build both review pages under ignored run_local/. Never publish or update docs here."""
from pathlib import Path
from string import Template

from m3_report import evaluate, load_study, sample_test, SEED

ROOT = Path(__file__).resolve().parents[2]
TEMPLATE = Template(Path(__file__).with_name("page_template.html").read_text(encoding="utf8"))
LABELS = {
    "constant": "ממוצע אימון קבוע",
    "curve": "עקומת ייחוס לפי זמן",
    "ridge": "Ridge",
    "tree": "עץ החלטה",
    "forest": "יער אקראי",
    "linear": "קו ישר",
    "bateman": "Bateman כללי",
    "age_weight_ke": "Bateman עם כיול פינוי",
    "age_weight_amplitude_and_ke": "Bateman עם כיול פינוי וגובה",
}


def comparison(scores):
    maximum = max(mae for mae, _ in scores.values())
    lines = []
    for key, (mae, rmse) in scores.items():
        inputs = "זמן"
        if key == "constant":
            inputs = "ללא קלט"
        if key.startswith("age_weight"):
            inputs = "זמן, גיל ומשקל"
        lines.append(
            f'<tr class="{key}"><th scope="row">{LABELS[key]}</th><td>{inputs}</td>'
            f'<td><span class="bar" style="width:{100 * mae / maximum:.2f}%"></span>'
            f'<bdi>{mae:.4f}</bdi></td><td>{rmse:.4f}</td></tr>'
        )
    return "".join(lines)


def private_table(rows):
    lines = []
    for number, (time, actual, prediction, error, inside) in enumerate(rows, 1):
        label = "כן" if inside else "לא"
        lines.append(
            f'<tr><th scope="row">{number}</th><td>{time}</td><td>{actual:.3f}</td>'
            f'<td>{prediction:.3f}</td><td dir="ltr">{error:+.3f}</td>'
            f'<td>{abs(error):.3f}</td><td>{label}</td></tr>'
        )
    first_miss = next((i for i, row in enumerate(rows, 1) if not row[-1]), None)
    example = ""
    if first_miss is not None:
        time, actual, prediction, error, _ = rows[first_miss - 1]
        direction = "גבוהה" if error > 0 else "נמוכה"
        example = (
            f'<p class="note"><strong>דוגמה לדיון בצוות · שורה {first_miss}</strong><br>'
            f'אחרי {time} דקות התחזית הייתה <bdi>{prediction:.3f}</bdi> מ״ג לליטר, '
            f'והמדידה הייתה <bdi>{actual:.3f}</bdi>. התחזית {direction} מהמדידה '
            f'ב־<bdi>{abs(error):.3f}</bdi> מ״ג לליטר. '
            'העקומה משתמשת בממוצע של עשרת האחרים. '
            'איזה הבדל בין אנשים יכול להסביר את הסטייה ואיך אפשר לבדוק את ההשערה?</p>'
        )
    return example + """
    <p>כל הריכוזים והשגיאות במ״ג לליטר. השגיאה החתומה היא התחזית פחות המדידה.
    ההכרעה חושבה לפני עיגול. מספר השורה מציין את סדר ההגרלה בלבד.</p>
    <div class="scroll"><table id="examples"><thead><tr>
    <th>שורה</th><th>דקות</th><th>מדידה</th><th>תחזית</th><th>שגיאה</th>
    <th>ערך מוחלט</th><th>בתוך 20%?</th></tr></thead><tbody>""" + "".join(lines) + "</tbody></table></div>"


def main():
    x, y = load_study()
    scores, stats, curve = evaluate(x, y)
    rows, sample_scores, hits = sample_test(y, curve)
    folder = ROOT / "run_local"
    folder.mkdir(exist_ok=True)
    numbers = {
        "comparison": comparison(scores), "seed": SEED, "hits": hits,
        "total": stats["within20"], "under": stats["under"], "over": stats["over"],
        "early": f'{stats["early"]:.3f}', "late": f'{stats["late"]:.3f}',
        "under_mae": f'{stats["under_mae"]:.3f}', "over_mae": f'{stats["over_mae"]:.3f}',
        "better": stats["better"], "train": f'{stats["train_mae"]:.4f}',
        "sample_mae": f'{sample_scores[0]:.4f}', "sample_rmse": f'{sample_scores[1]:.4f}',
        "curve_mae": f'{scores["curve"][0]:.4f}', "curve_rmse": f'{scores["curve"][1]:.4f}',
        "mae_gap": f'{scores["curve"][0] - scores["forest"][0]:.4f}',
        "reduction": f'{100 * (1 - scores["curve"][0] / scores["constant"][0]):.1f}',
    }
    for private in (False, True):
        name = "private.html" if private else "aggregate.html"
        status = "טיוטה מקומית בלבד · כולל מדידות" if private else "טיוטת צוות · תוצאות מצרפיות בלבד"
        details = private_table(rows) if private else (
            '<p class="note">פירוט 30 המדידות נשמר בתצוגת הצוות המקומית עד לאישור השיתוף.</p>'
        )
        html = TEMPLATE.substitute(numbers, status=status, details=details)
        (folder / name).write_text(html, encoding="utf8")
    print("Review pages written locally. docs/index.html was not changed.")


if __name__ == "__main__":
    main()
