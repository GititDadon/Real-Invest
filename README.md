<div align="center">

# 🏠 RealVest

<p dir="rtl"><b>ניתוח השקעות נדל"ן בישראל, על מודעות אמיתיות מאתר יד 2</b></p>

![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite_8-646CFF?logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_3.4-0F172A?logo=tailwindcss&logoColor=38BDF8)
![Zod](https://img.shields.io/badge/Zod_4-3E67B1?logo=zod&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

</div>

<div dir="rtl">

---

## 📄 מסמכים

| | מסמך | מה יש בו |
| :---: | --- | --- |
| 📘 | [מסמך אפיון](https://claude.ai/artifact/JbutGWFbX2LhNQUKivFsGK) | איך המערכת בנויה ומה היא מכילה, ב-4 עמודים |
| 🧰 | [מפת הטכנולוגיות והכלים](https://claude.ai/artifact/26kTKLPc88C6v7BL3J7GU4) | כל כלי: מה הוא עושה, איך הוא עובד ואיפה הוא באתר |
| 🧮 | [נוסחת הציון](docs/ALGORITHMS.md) | איך מחושב ציון ההשקעה |
| 🎨 | [מערכת העיצוב](docs/DESIGN_SYSTEM.md) | הצבעים, הגופנים והמרווחים של האתר, ואיך משתמשים בהם |
| 💬 | [עיצוב ההודעות](docs/MESSAGES_DESIGN.md) | איך נראית כל הודעה באתר |

---

## ✨ מה אפשר לעשות

- 🔍 **לחפש** דירות מיד 2 במשפט חופשי, בעזרת בינה מלאכותית.
- 📊 **לנתח השקעה:** משכנתא, תשואה, תזרים, ציון מ-0 עד 100 ורמת סיכון. אפשר לייצא את הניתוח לקובץ PDF.
- ⚖️ **להשוות** בין 2 ל-3 נכסים, עם תובנות של בינה מלאכותית.
- 💾 **לשמור** עד 50 נכסים ואת היסטוריית הניתוחים.

---

## 🏗️ איך זה בנוי

</div>

```mermaid
flowchart RL
    C["לקוח<br/>React"] -->|JWT| S["שרת<br/>Express"]
    S --> DB[("MongoDB")]
    S --> Y["מודעות<br/>ReefAPI"]
    S --> AI["בינה מלאכותית<br/>Groq"]
    S --> G["יישובים<br/>data.gov.il"]
```

<div dir="rtl">

הלקוח שולח כל בקשה לשרת. בשרת יש שמונה שכבות: נתיבים, middleware, ולידציה, בקרים, שירותים, אינטגרציות, מודלים והגדרות. רק השרת פונה לשירותים החיצוניים, וכל המפתחות נמצאים בו.

---

## 🚀 הפעלה במחשב

צריך להתקין Node.js בגרסה 22 ומעלה.

**1. הורדת הקוד:**

</div>

```bash
git clone https://github.com/GititDadon/Real-Invest.git
cd Real-Invest
```

<div dir="rtl">

**2. הפעלת השרת.** הוא עולה בפורט 5001:

</div>

```bash
cd server
npm install
npm run dev
```

<div dir="rtl">

**3. הפעלת הלקוח, בחלון טרמינל נוסף.** פותחים בדפדפן את הכתובת `http://localhost:5173`:

</div>

```bash
cd client
npm install
npm run dev
```

<div dir="rtl">

**4. משתני סביבה.** יוצרים קובץ `.env` בתיקייה `server`, עם המשתנים האלה:

| משתנה | למה הוא צריך |
| --- | --- |
| `MONGO_URI` | הכתובת של מסד הנתונים |
| `JWT_SECRET` | סוד לחתימת ההתחברות, לפחות 32 תווים |
| `REEF_API_KEY` | המפתח לנתוני הנכסים. בלעדיו אין נכסים |
| `GROQ_API_KEY` | המפתח לבינה המלאכותית. לא חובה |

> [!TIP]
> לטעינת נתוני דמו מריצים בתיקייה `server` את הפקודה `npm run seed`. היא לא משתמשת בקרדיטים של ReefAPI.

---

## 🧪 בדיקות

| איפה | פקודה |
| --- | --- |
| בשרת | `cd server && npm test` |
| בלקוח | `node --test client/tests/` |

</div>
