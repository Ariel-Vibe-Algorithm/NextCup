# NextCup: קו בסיס לחיזוי ריכוז קפאין

**יעד:** לחזות את ריכוז הקפאין בפלזמה, במ״ג לליטר, בזמן נתון אחרי מנת קפה אחת.

**קו הבסיס:** בכל פיצול חוזים תמיד את ממוצע ריכוזי הקפאין בנתוני האימון. החיזוי לא משתמש בזמן שעבר מאז השתייה.

**בדיקה:** 110 מדידות כמותיות מ־11 נבדקים אחרי מנת קפה של כ־96 מ״ג קפאין. בכל פיצול נבדק אדם אחד שלא נכלל באימון. מדידות הבסיס שהיו מתחת לסף הכימות לא נספרו כאפס.

**תוצאה:** השגיאה המוחלטת הממוצעת היא **0.578 מ״ג לליטר**.

[מקור הנתונים: Tosri, טבלה 12B](https://archive.lib.cmu.ac.th/full/T/2009/phar0209nt_ch3.pdf#page=20).

**שחזור:** מכינים CSV פרטי לפי [הדוח שכבר מוזג ל-main](https://github.com/Ariel-Vibe-Algorithm/NextCup/blob/2ae974c7bece6150e1ad305c1c0aba450b6e7b09/docs/m3_caffeine_evaluation.md#שחזור-הניתוח). לאחר ההכנה, מריצים מהתיקייה שבה נמצא הקובץ:

```python
import csv
from collections import defaultdict
from math import sqrt
from statistics import mean

by_person = defaultdict(list)
with open('tosri_long_plus_age.csv', encoding='utf-8-sig', newline='') as f:
    for row in csv.DictReader(f):
        by_person[row['subject_id']].append(float(row['caffeine_mg_l']))
assert len(by_person) == 11 and sum(map(len, by_person.values())) == 110
errors = []
for person, actual in by_person.items():
    predicted = mean(y for other, values in by_person.items() if other != person for y in values)
    errors.extend(y - predicted for y in actual)
print(f'MAE={mean(abs(e) for e in errors):.4f}; RMSE={sqrt(mean(e*e for e in errors)):.4f}')
```

פלט צפוי: MAE=0.5784; RMSE=0.7077 במ״ג/ליטר. [מחברת החקירה המקורית](https://github.com/Ariel-Vibe-Algorithm/NextCup/blob/7f69ad5046a8268fb1ccd6fbf277a33dc92249ca/notebooks/caffeine_pk_signal.ipynb).

זהו אומדן לימודי לקבוצה ולמנה שנבדקו, לא בדיקת דם ולא ייעוץ רפואי.
