# RealVest

Real Estate Investment Decision Support System

## About

מערכת לתמיכה בקבלת החלטות בהשקעות נדל״ן בישראל, הכוללת מאגר נכסים, ניתוח פיננסי, הערכת תשואה, דירוג כדאיות והשוואת השקעות.

פרויקט גמר במסגרת תוכנית הדסים.

## Technology Stack

- React + Vite
- Node.js
- Express.js
- MongoDB Atlas
- Mongoose
- TanStack Query
- Axios
- React Router
- Recharts
- Lucide React
- Motion

## Project Structure

- `client/` — Frontend
- `server/` — Backend
- `docs/` — Project documentation
- `.github/` — GitHub configuration

## Installation

Clone the repository and run:

```
cd realvest

cd client
npm install

cd ../server
npm install
```

Create a `.env` file inside the server directory according to `.env.example`.

## Running the Project

Backend:

```
cd server
npm run dev
```

Frontend — in a separate terminal:

```
cd client
npm run dev
```

Frontend: http://localhost:5173

Backend: http://localhost:5001

## Development Modules

| Module | Responsibility |
|---|---|
| Properties | Database, CRUD, search and filtering |
| Authentication | Users, authentication and investor profile |
| Financial Engine | Rent estimation, ROI, mortgage and cash flow |
| Recommendations | Investment scoring, risk, comparison and dashboard |

## Design System

- Direction: RTL
- Language: Hebrew
- Currency: ILS
- Fonts: Heebo and Inter
- Primary: #244B43
- Dark: #142523
- Success: #086B50
- Accent: #E6D2BC
- Background: #F6F5F3
- Surface: #FFFFFF

All developers must follow the approved design and maintain visual consistency.

## Git Workflow

- Never develop directly on main.
- Create a separate feature branch for each task.
- Use descriptive commit messages.
- Submit a Pull Request before merging.
- At least one team member should review each Pull Request.
- Never commit passwords, API keys or environment files.
- Manage development tasks through GitHub Projects.

## Project Status

Initial MERN project structure. Business logic and application screens will be implemented by the development team.