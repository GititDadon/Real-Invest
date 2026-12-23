import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import { isDbConnected } from "./config/db.js";
import { notFound, errorHandler } from "./middleware/error.middleware.js";
import analysisRoutes from "./routes/analysis.routes.js";
import authRoutes from "./routes/auth.routes.js";
import financeRoutes from "./routes/finance.routes.js";
import propertyRoutes from "./routes/property.routes.js";
import savedPropertyRoutes from "./routes/savedProperty.routes.js";
import userRoutes from "./routes/user.routes.js";
import { aiSearch } from "./routes/aiSearch.js";

const app = express();

app.use(helmet());

app.use(cors({
  origin: env.CLIENT_ORIGINS,
}));

app.use(express.json({ limit: "100kb" }));

app.get("/", (req, res) => {
  res.status(200).json({ success: true, message: "RealVest API is running" });
});

// בדיקת תקינות השרת
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "RealVest API is running",
    database: isDbConnected() ? "connected" : "disconnected",
  });
});

// הרשמה והתחברות
app.use("/api/auth", authRoutes);

// המשתמש המחובר ופרופיל המשקיע
app.use("/api/users", userRoutes);

// נתיבי הנכסים
app.use("/api/properties", propertyRoutes);

// נכסים שמורים של המשתמש
app.use("/api/saved-properties", savedPropertyRoutes);

// ניתוחי השקעה של המשתמש
app.use("/api/analyses", analysisRoutes);

// חישוב מהיר בלי שמירה
app.use("/api/finance", financeRoutes);

// חיפוש נכסים בשפה חופשית (AI)
app.use("/api/ai", aiSearch());

// נתיב שלא קיים, ואחריו טיפול מרוכז בשגיאות (חייבים להיות אחרונים)
app.use(notFound);
app.use(errorHandler);

export default app;
