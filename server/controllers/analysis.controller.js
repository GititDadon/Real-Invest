import mongoose from "mongoose";
import Analysis from "../models/Analysis.js";

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

export async function getAllAnalyses(req, res) {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({ message: "מסד הנתונים אינו מחובר כרגע" });
    }

    const query = Analysis.find().sort({ createdAt: -1 });
    if (mongoose.modelNames().includes("Property")) {
      query.populate("propertyId");
    }

    const analyses = await query;
    return res.status(200).json({ analyses });
  } catch (err) {
    console.error("GET /api/analyses error:", err);
    return res.status(500).json({ message: "שגיאה בטעינת היסטוריית הניתוחים" });
  }
}

export async function createAnalysis(req, res) {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({ message: "מסד הנתונים אינו מחובר כרגע" });
    }

    const body = req.body || {};
    const payload = {
      ...body,
      propertyName: body.propertyName ?? body.propertyTitle ?? body.title,
      purchasePrice: body.purchasePrice ?? body.propertyPrice ?? body.price,
      monthlyRent:
        body.monthlyRent ??
        body.estimatedMonthlyRent ??
        body.rent ??
        body.expectedRent,
      capRate: body.capRate ?? body.grossYield ?? body.yield,
      cashFlow: body.cashFlow ?? body.monthlyCashFlow,
    };

    const created = await Analysis.create(payload);
    return res.status(201).json({ analysis: created });
  } catch (err) {
    console.error("POST /api/analyses error:", err);
    return res.status(400).json({ message: "שגיאה בשמירת הניתוח" });
  }
}

export async function deleteAnalysisById(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "מזהה ניתוח לא תקין" });
    }

    if (!isDbConnected()) {
      return res.status(503).json({ message: "מסד הנתונים אינו מחובר כרגע" });
    }

    const deleted = await Analysis.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: "הניתוח לא נמצא" });
    }

    return res.status(200).json({ ok: true, id, source: "mongodb" });
  } catch (err) {
    console.error("DELETE /api/analyses/:id error:", err);
    return res.status(500).json({ message: "שגיאה במחיקת הניתוח" });
  }
}