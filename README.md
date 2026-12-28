<div align="center">

# 🏠 RealVest

**ניתוח השקעות נדל"ן בישראל, על מודעות אמיתיות מיד2**

![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite_8-646CFF?logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Zod](https://img.shields.io/badge/Zod_4-3E67B1?logo=zod&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

</div>

---

## 📄 מסמכים

| | מסמך | מה יש בו |
| :---: | --- | --- |
| 📘 | [מסמך אפיון](https://claude.ai/artifact/JbutGWFbX2LhNQUKivFsGK) | איך המערכת בנויה ומה היא מכילה, ב-4 עמודים |
| 🧰 | [מפת הטכנולוגיות והכלים](https://claude.ai/artifact/26kTKLPc88C6v7BL3J7GU4) | כל כלי: מה הוא עושה, איך הוא עובד ואיפה הוא באתר |
| 🧮 | [נוסחת הציון](docs/ALGORITHMS.md) | איך מחושב ציון ההשקעה |
| 💬 | [עיצוב ההודעות](docs/MESSAGES_DESIGN.md) | איך נראית כל הודעה באתר |

---

## ✨ מה אפשר לעשות

- 🔍 **לחפש** דירות מיד2 במשפט חופשי, בעזרת AI.
- 📊 **לנתח עסקה:** משכנתא, תשואה, תזרים, ציון 0 עד 100 ורמת סיכון, וייצוא ל-PDF.
- ⚖️ **להשוות** בין 2 ל-3 נכסים, עם תובנות AI.
- 💾 **לשמור** עד 50 נכסים ואת היסטוריית הניתוחים.

---

## 🏗️ איך זה בנוי

```mermaid
flowchart LR
    C[לקוח React] -->|JWT| S[שרת Express<br/>8 שכבות]
    S --> DB[(MongoDB)]
    S --> Y[ReefAPI · יד2]
    S --> AI[Groq · AI]
    S --> G[data.gov.il · למ"ס]
```

השרת בנוי משכבות: נתיבים ← middleware ← ולידציה ← בקרים ← שירותים ← אינטגרציות ומודלים. רק השרת פונה לשירותים החיצוניים, וכל המפתחות נמצאים בו.

---

## 🚀 הפעלה במחשב

צריך Node.js 22 ומעלה.

```bash
git clone https://github.com/GititDadon/Real-Invest.git
cd Real-Invest

# שרת: http://localhost:5001
cd server && npm install && npm run dev

# לקוח, בטרמינל נוסף: http://localhost:5173
cd client && npm install && npm run dev
```

בקובץ `server/.env` צריך את המשתנים האלה:

```env
MONGO_URI=...
JWT_SECRET=...        # לפחות 32 תווים
REEF_API_KEY=...      # בלי מפתח אין נכסים
GROQ_API_KEY=...      # רשות, בשביל ה-AI
```

> [!TIP]
> `npm run seed` בתיקייה `server` טוען נתוני דמו, בלי קרדיטים של ReefAPI.

---

## 🧪 בדיקות

| | פקודה |
| --- | --- |
| שרת | `cd server && npm test` |
| לקוח | `node --test client/tests/` |
