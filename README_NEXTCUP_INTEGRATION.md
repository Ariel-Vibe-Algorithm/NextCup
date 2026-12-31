# NextCup · הפעלת M3 ושחזור התוצאות

כל הפקודות מיועדות ל־PowerShell משורש עותק האינטגרציה, עם Python 3.11. הפקודות מניחות ש־uv מותקן. אם כבר קיימת סביבת עבודה, אפשר לבחור שמות חדשים לסביבות. קובצי התלויות ל־M2 נשארו נפרדים.

## 1. הדמו

```powershell
uv venv --python 3.11 .venv-app
uv pip install --python .venv-app/Scripts/python.exe -r requirements.txt
.\.venv-app\Scripts\python.exe -m streamlit run app.py
```

העמוד הראשי מציג את [תכנון היום](docs/demo-app/README.md). פותחים את **המדע** כדי לעבור לעקומה ולמסך M3 המקורי. אם קיים עותק מאושר של `caffeine_model.json`, מציבים אותו ליד `app.py`. בעותק נקי האפליקציה משתמשת בעשרת הממוצעים הקבוצתיים המעוגלים לשש ספרות אחרי הנקודה. כדי לשחזר את קובץ המחקר המקומי אפשר להשתמש בסעיף הבא. אם קובץ מקומי קיים ופגום תוצג שגיאה.

הסליידר מציג דקות. ב־60 דקות צפוי 2.08 mg/L, וב־240 דקות 1.27 mg/L. הסמן נע יחד עם התוצאה. ערכי הביניים מחושבים באינטרפולציה ליניארית. טווח הקלט הוא 10–720 דקות. הגרף מתאר ממוצע קבוצתי אחרי מנה אחת של כ־96.34 מ״ג. זהו כלי לימודי שאינו מספק מדידה אישית או ייעוץ רפואי.

## 2. שחזור בעותק נקי

```powershell
uv venv --python 3.11 .venv-m3
uv pip install --python .venv-m3/Scripts/python.exe -r requirements-m3.txt
.\.venv-m3\Scripts\python.exe build_reference.py
```

הפקודה האחרונה יוצרת JSON חדש רק אם הקובץ חסר. הגרסה המקורית של קובץ v1 נתמכת. הגרסה שנבנית כעת מוסיפה מקור, יחידת זמן ומספר משתתפים. שמירת הקובץ מתבצעת בנפרד מהאפליקציה. אין אימון או הורדת נתונים בזמן הפעלת המסך.

ברירת המחדל היא קריאת [פרק 3 של Tosri](https://archive.lib.cmu.ac.th/full/T/2009/phar0209nt_ch3.pdf) ישירות לזיכרון. הקוד בודק את מבנה טבלאות 2 ו־12B. אם אין רשת, בוחרים אחת משתי חלופות לפני הרצת סקריפט הבנייה או הפעלת הקרנל.

- `$env:NEXTCUP_TOSRI_PDF = 'C:\private\phar0209nt_ch3.pdf'` עבור פרק 3 בלבד.
- `$env:NEXTCUP_PREPARED_CSV = 'C:\private\tosri_long_plus_age.csv'` עבור פלט [סקריפט ההכנה של איתן](docs/m3_caffeine_evaluation.md). קלט זה קודם ל־PDF, מכיל 110 מדידות וזמן בשעות, והריכוז בו כבר במ״ג לליטר.

אם ברשותכם CSV גולמי מאושר בפורמט הדקות של הצוות, אפשר לבנות מודל גם באמצעות `.\.venv-app\Scripts\python.exe nextcup_pk.py train "C:\private\caffeine_pk_tosri2009.csv" --export caffeine_model.json`. אין לבצע המרת יחידות שנייה.

## 3. בדיקות

```powershell
.\.venv-app\Scripts\python.exe -m unittest -v test_nextcup_curve_adapter
.\.venv-app\Scripts\python.exe nextcup_pk.py predict caffeine_model.json 60
.\.venv-app\Scripts\python.exe smoke_streamlit.py
```

בדיקות היחידה יוצרות קלט סינתטי זמני. בדיקת המסך משתמשת ב־JSON המקומי, נפתחת דרך `app.py`, בודקת את הערך והסמן ומדמה כשלים בקריאה בלי לשנות את הקובץ.

## 4. מחברת ועמוד התוצאות

ב־VS Code פותחים את [מחברת M3](notebooks/m3_caffeine.ipynb), בוחרים את הקרנל של `.venv-m3` ומפעילים Restart Kernel ואז Run All. כל ארבעת תאי הקוד צריכים לרוץ לפי הסדר. הפלט כולל מדדים מצרפיים בלבד.

```powershell
.\.venv-m3\Scripts\python.exe experiments/m3_pk/build_page.py
```

הפקודה מייצרת שתי תצוגות מקומיות בתיקייה המוחרגת `run_local`. הקובץ `aggregate.html` מכיל את המדדים. הקובץ `private.html` כולל גם 30 מדידות, תחזיות, שגיאות וסימון בטווח של 20%. אין לצרף את הגרסה הפרטית ל־Git. הבנייה אינה משנה את `docs/index.html`, כדי לשמור עריכות של הצוות.

המדגם נוצר בעזרת NumPy 2.3.5, סדר מספרי של מזהה נבדק וזמן, ו־`default_rng(42).choice(110, size=30, replace=False)`. המדגם נשמר כפי שהוגרל ב־20.12. אין להחליף הגרלה לפי התוצאות. התוצאות נבדקות מול הפלט של אותה ריצה. לפני פרסום יש לברר הרשאות ולתעד את החלטת הצוות לגבי משמעות הסטייה של 20%.

## 5. פרטיות והיסטוריה

יש לשמור מחוץ ל־Git קובצי מקור, פלט לפי מדידה, JSON מאומן, קובצי joblib, ארכיונים וסביבות מקומיות. לפני שיתוף בודקים את רשימת השינויים ואת פלט המחברת. אין להעלות עמוד עם מדידות לפני בירור הרשאה.

דשבורד M2 נשמר ב־`legacy/app.py`. להרצתו בעותק שמבוסס על main הנוכחי משתמשים ב־`python -m streamlit run legacy/app.py` משורש הריפו. אחרי ארגון #7 הנתונים ו־analysis.py עוברים יחד איתו ל־legacy. אפליקציית M3 אינה מייבאת אותם.
