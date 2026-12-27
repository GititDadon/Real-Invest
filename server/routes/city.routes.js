import express from "express";
import { getCities } from "../controllers/city.controller.js";

const router = express.Router();

// GET /api/cities  (every locality in Israel, by district, from data.gov.il)
router.get("/", getCities);

export default router;
