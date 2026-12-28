# RealVest

מערכת לניתוח השקעות נדל"ן בישראל. המשתמש מחפש מודעות אמיתיות מיד2, מנתח עסקה (משכנתא, תשואה, תזרים, ציון וסיכון), משווה בין נכסים ושומר ניתוחים. בינה מלאכותית עוזרת בחיפוש בשפה חופשית ובתובנות בהשוואה.

- **לקוח:** React 19 ו-Vite 8.
- **שרת:** Node.js, Express 5 ו-MongoDB.
- **נתונים:** מודעות יד2 דרך ReefAPI, ויישובים ושכר דירה מהלמ"ס.

---

## תוכן העניינים

1. [מסמכים וקישורים](#מסמכים-וקישורים)
2. [הכלים והטכנולוגיות](#הכלים-והטכנולוגיות)
3. [תרשים זרימה](#תרשים-זרימה)
4. [8 שכבות השרת](#8-שכבות-השרת)
5. [הורדה והפעלה במחשב](#הורדה-והפעלה-במחשב)
6. [משתני סביבה](#משתני-סביבה)
7. [פקודות](#פקודות)
8. [בדיקות](#בדיקות)
9. [איך משתמשים באתר](#איך-משתמשים-באתר)
10. [מבנה התיקיות](#מבנה-התיקיות)

---

## מסמכים וקישורים

| מסמך | מה יש בו |
| --- | --- |
| [מסמך אפיון](https://claude.ai/artifact/JbutGWFbX2LhNQUKivFsGK) | 4 עמודים: מטרה, יכולות, ארכיטקטורה, מודל נתונים, חישובים, אבטחה, פריסה ומגבלות |
| [מפת הטכנולוגיות, השכבות והכלים](https://claude.ai/artifact/26kTKLPc88C6v7BL3J7GU4) | הסבר מפורט על כל כלי: מה הוא עושה, איך הוא עובד, איפה הוא באתר ולמה בחרנו בו |
| [docs/ALGORITHMS.md](docs/ALGORITHMS.md) | נוסחת ציון ההשקעה |
| [docs/MESSAGES_DESIGN.md](docs/MESSAGES_DESIGN.md) | עיצוב ההודעות והכותרות באתר (רכיב `Notice`) |
| [docs/profile-access.md](docs/profile-access.md) | גישה לפרופיל המשקיע |
| [docs/DASHBOARD_MERGE_DIFFERENCES.md](docs/DASHBOARD_MERGE_DIFFERENCES.md) | ההבדלים במיזוג הדשבורד |
| [docs/design/compare-messages-mockup.html](docs/design/compare-messages-mockup.html) | הדמיה של הודעות דף ההשוואה |

**קבצים שעדיין ריקים:** `SPECIFICATION.md`, `TECHNICAL_SPECIFICATION.md`, `API.md`, `DATABASE.md`, `DEPLOYMENT.md`, `TEST_PLAN.md`, `DEMO_SCRIPT.md`, `MEETING_NOTES.md` ו-`TEAM_RESPONSIBILITIES.md`, כולם בתיקייה `docs/`.

---

## הכלים והטכנולוגיות

| תחום | כלי | תפקיד |
| --- | --- | --- |
| ממשק | React 19, React Router 7 | 8 דפים, ניתוב והגנה על דפים |
| בנייה | Vite 8 | שרת פיתוח ובניית קבצים לפרסום |
| שרת | Express 5 | API עם 8 שכבות |
| ולידציה | Zod 4 | בדיקת בקשות, משתני סביבה ותשובות AI |
| מסד נתונים | MongoDB ו-Mongoose 9 | משתמשים, נכסים שמורים וניתוחים |
| התחברות | bcryptjs, jsonwebtoken, jose, Google Identity | סיסמה, טוקן JWT והתחברות עם Google |
| אבטחה | helmet, cors, express-rate-limit | כותרות אבטחה, הרשאת מקור והגבלת קצב |
| נתוני נכסים | ReefAPI | מודעות יד2 אמיתיות |
| בינה מלאכותית | Groq (`groq-sdk`), המודל `openai/gpt-oss-20b` | חיפוש בשפה חופשית, יועץ ותובנות השוואה |
| נתונים פתוחים | data.gov.il (הלמ"ס) | כל היישובים בישראל וממוצעי שכר דירה |
| מסמכים | html2canvas, jsPDF | ייצוא ניתוח ל-PDF |
| ממשק | lucide-react, Heebo, Inter | אייקונים וגופנים |
| תקשורת | axios | קריאות API מהלקוח |
| בדיקות | Vitest, Supertest, `node:test` | בדיקות לשרת וללקוח |
| פריסה | Vercel | אירוח הלקוח |

---

## תרשים זרימה

```mermaid
flowchart TD
    U[משתמש בדפדפן] --> C[לקוח React<br/>pages · components · hooks]
    C -->|axios + JWT| R[1. routes]
    R --> M[2. middleware<br/>requireDb · authenticate · rate limit]
    M --> V[3. validators<br/>Zod]
    V --> CT[4. controllers]
    CT --> S[5. services<br/>analysis · finance · scoring · risk]
    S --> I[6. integrations]
    S --> MD[7. models<br/>Mongoose]
    MD --> DB[(MongoDB)]
    I --> REEF[ReefAPI<br/>יד2]
    I --> GOV[data.gov.il<br/>הלמ"ס]
    S --> AI[Groq<br/>gpt-oss-20b]
    CFG[8. config<br/>env · db · constants] -.-> S
    M -.->|שגיאה| E[errorHandler<br/>success: false, code, message]
```

**דוגמה: שמירת ניתוח (`POST /api/analyses`)**

1. `requireDb` בודק שהמסד מחובר.
2. `authenticate` מאמת את ה-JWT.
3. `analysisLimiter` מגביל ל-30 ניתוחים ב-15 דקות.
4. `validate` מריץ את `createAnalysisSchema`.
5. הבקר `createAnalysis` מעביר את הבקשה לשירות.
6. השירות מביא תמונת מצב של הנכס, מהמטמון או מ-ReefAPI.
7. השירות מחשב תשואה, משכנתא, ציון וסיכון.
8. `Analysis.create` שומר את הניתוח, והשרת מחזיר 201.

---

## 8 שכבות השרת

| # | שכבה | תיקייה | תפקיד |
| --- | --- | --- | --- |
| 1 | נתיבים | `server/routes/` | URL ושיטה, ושרשרת של middleware ובקר |
| 2 | Middleware | `server/middleware/` | התחברות, מסד זמין, הגבלת קצב וטיפול בשגיאות |
| 3 | ולידציה | `server/validators/` | סכמות Zod. הערכים שעברו נשמרים ב-`req.validated` |
| 4 | בקרים | `server/controllers/` | קוראים מהבקשה, מפעילים שירות ומחזירים JSON |
| 5 | שירותים | `server/services/` | הלוגיקה העסקית והמטמון |
| 6 | אינטגרציות | `server/integrations/` | ReefAPI ו-data.gov.il, כל אחת עם client, mapper ו-errors |
| 7 | מודלים | `server/models/` | `User`, `SavedProperty`, `Analysis` ו-`propertySnapshot` |
| 8 | הגדרות | `server/config/` | `env.js` (נבדק עם Zod), `db.js` ו-`constants.js` |

---

## הורדה והפעלה במחשב

### מה צריך להתקין

- [Node.js](https://nodejs.org) גרסה 22 ומעלה.
- Git.
- חיבור ל-MongoDB, למשל [MongoDB Atlas](https://www.mongodb.com/atlas). בלי מסד השרת עולה, אבל רק נתיבי הנכסים עובדים.
- מפתח ReefAPI. בלי מפתח אין נכסים.
- מפתח Groq. רשות: בלי מפתח, החיפוש עובר לפענוח המקומי.

### 1. הורדת הקוד

```bash
git clone https://github.com/GititDadon/Real-Invest.git
cd Real-Invest
```

### 2. הפעלת השרת

```bash
cd server
npm install
```

יוצרים קובץ `server/.env` (ראו [משתני סביבה](#משתני-סביבה)), ואז מריצים:

```bash
npm run dev
```

השרת עולה בכתובת `http://localhost:5001`. בדיקת תקינות: `http://localhost:5001/api/health`.

### 3. הפעלת הלקוח

בחלון טרמינל נוסף:

```bash
cd client
npm install
npm run dev
```

פותחים את `http://localhost:5173`. בזמן פיתוח, כל בקשה ל-`/api` עוברת לשרת בפורט 5001.

### 4. נתוני דמו (רשות)

```bash
cd server
npm run seed            # מוסיף משתמשי דמו, נכסים וניתוחים
npm run seed -- --reset # מוחק את נתוני הדמו ומוסיף אותם מחדש
```

- **מה צריך ב-`.env`:** `MONGO_DB_NAME=realvest_dev` ו-`SEED_USER_PASSWORD`.
- **עלות:** הסקריפט לא משתמש בקרדיטים של ReefAPI.
- **אזהרה:** לא מריצים אותו על המסד של האתר החי.

---

## משתני סביבה

### שרת (`server/.env`)

| משתנה | חובה | ברירת מחדל | תפקיד |
| --- | --- | --- | --- |
| `MONGO_URI` | בפרודקשן | – | כתובת MongoDB. גם `MONGODB_URI` מתקבל |
| `MONGO_DB_NAME` | לא | `realvest` | שם המסד, כשהכתובת לא כוללת שם |
| `JWT_SECRET` | בפרודקשן | – | סוד לחתימת טוקנים, לפחות 32 תווים |
| `JWT_EXPIRES_IN` | לא | `7d` | תוקף הטוקן |
| `REEF_API_KEY` | בפרודקשן | – | מפתח ReefAPI |
| `GROQ_API_KEY` | לא | – | מפתח Groq לבינה המלאכותית |
| `GROQ_DAILY_LIMIT` | לא | `30` | מכסה יומית לחיפוש וליועץ |
| `GROQ_COMPARE_DAILY_LIMIT` | לא | `200` | מכסה יומית לתובנות ההשוואה |
| `GOOGLE_CLIENT_ID` | לא | – | התחברות עם Google |
| `CLIENT_URL` | לא | `http://localhost:5173` | מקורות מורשים ל-CORS. כמה כתובות מפרידים בפסיק |
| `PORT` | לא | `5001` | פורט השרת |
| `SAVED_PROPERTY_TTL_HOURS` | לא | `24` | כל כמה זמן בודקים נכס שמור מול יד2 |
| `ANALYSIS_CACHE_TTL_MINUTES` | לא | `60` | מטמון לניתוח |
| `LINK_LISTING_CACHE_MINUTES` | לא | `10` | מטמון למודעה שנפתחה מקישור |
| `MAX_REFRESH_PER_REQUEST` | לא | `5` | כמה נכסים שמורים מרעננים בבקשה אחת |
| `SEED_USER_PASSWORD` | ל-seed | – | הסיסמה של משתמש הדמו |

### לקוח (`client/.env`)

| משתנה | תפקיד |
| --- | --- |
| `VITE_API_URL` | כתובת השרת. בלי ערך, הלקוח משתמש ב-`/api` |
| `VITE_GOOGLE_CLIENT_ID` | מזהה Google לכפתור ההתחברות |

הקבצים `.env` לא נכנסים ל-Git (ראו `.gitignore`).

---

## פקודות

| איפה | פקודה | מה היא עושה |
| --- | --- | --- |
| `server` | `npm run dev` | מריצה את השרת עם nodemon, שמפעיל אותו מחדש בכל שינוי |
| `server` | `npm start` | מריצה את השרת |
| `server` | `npm test` | מריצה את בדיקות השרת (Vitest) |
| `server` | `npm run seed` | טוענת נתוני דמו |
| `client` | `npm run dev` | מריצה את הלקוח בזמן פיתוח |
| `client` | `npm run build` | בונה את התיקייה `dist` לפרסום |
| `client` | `npm run preview` | מציגה את הגרסה הבנויה |
| `client` | `npm run lint` | מריצה ESLint |

---

## בדיקות

- **שרת:** 18 קבצי בדיקה בתיקייה `server/tests/`, עם Vitest ו-Supertest. מריצים `cd server && npm test`.
- **לקוח:** 21 קבצי בדיקה בתיקייה `client/tests/`, עם `node:test`. מריצים `node --test client/tests/` מתיקיית השורש.

---

## איך משתמשים באתר

1. **הרשמה או התחברות** (`/register`, `/login`): עם אימייל וסיסמה, או עם Google.
2. **פרופיל משקיע** (`/profile`):
    - תקציב, הון עצמי, הכנסה והוצאות.
    - מטרת השקעה, רמת סיכון ועד 4 ערים מועדפות.
3. **דשבורד** (`/dashboard`):
    - חיפוש בשפה חופשית, למשל "דירת 3 חדרים בבאר שבע עד מיליון וחצי".
    - מפת הזדמנויות, המלצות ויועץ השקעות.
4. **מאגר נכסים** (`/properties`): מודעות מיד2 לפי הערים המועדפות, שנטענות בדפים. אפשר לשמור עד 50 נכסים.
5. **מנתח עסקאות** (`/analysis`):
    - בוחרים נכס שמור או מדביקים קישור מיד2.
    - מגדירים משכנתא, שכר דירה והוצאות.
    - מקבלים תשואה, תזרים, ציון 0 עד 100 ורמת סיכון.
    - אפשר לייצא את הניתוח ל-PDF.
6. **השוואה** (`/compare`): 2 עד 3 נכסים זה לצד זה, עם תובנות AI.
7. **ניתוחים שמורים** (`/saved`): היסטוריית הניתוחים, עם סינון לפי עיר.

---

## מבנה התיקיות

```
Real-Invest/
├── client/                 # React + Vite
│   ├── src/
│   │   ├── pages/          # 8 דפים
│   │   ├── components/     # רכיבים לפי תחום
│   │   ├── context/        # משתמש מחובר, נכסים שמורים
│   │   ├── hooks/          # לוגיקה לשימוש חוזר
│   │   ├── services/       # קריאות API (axios)
│   │   ├── utils/          # חישובים ועזרים
│   │   ├── data/           # cbsRent.json, ערים
│   │   └── styles/         # CSS ו-variables.css
│   ├── tests/
│   └── vercel.json
├── server/                 # Express
│   ├── routes/ middleware/ validators/ controllers/
│   ├── services/ integrations/ models/ config/
│   ├── utils/ scripts/ data/
│   ├── tests/
│   ├── app.js
│   └── server.js
├── docs/
└── .github/                # תבניות Issues ו-PR
```
