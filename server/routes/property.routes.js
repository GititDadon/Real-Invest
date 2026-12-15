
import express from "express";
import { getProperties } from "../controllers/property.controller.js";

const router = express.Router();

// GET /api/properties
router.get("/", getProperties);

export default router;
