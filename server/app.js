import { aiSearch } from "./routes/aiSearch.js";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import propertyRoutes from "./routes/property.routes.js";
const app = express();

app.use(helmet());

app.use(cors({
  origin: "http://localhost:5173"
}));

app.use(express.json());
app.use("/api/ai", aiSearch());

// בדיקת תקינות השרת
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "RealVest API is running"
  });
});

// נתיבי הנכסים
app.use("/api/properties", propertyRoutes);

export default app;
