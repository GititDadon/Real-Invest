import "dotenv/config";
import connectDB from "./config/db.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import propertyRoutes from "./routes/property.routes.js";
import analysisRoutes from "./routes/analysis.routes.js";

const app = express();

app.use(helmet());

app.use(cors({
  origin: "http://localhost:5173"
}));

app.use(express.json());

// בדיקת תקינות השרת
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "RealVest API is running"
  });
});

// נתיבי הנכסים
app.use("/api/properties", propertyRoutes);

// נתיבי הניתוחים
app.use("/api/analyses", analysisRoutes);

export default app;