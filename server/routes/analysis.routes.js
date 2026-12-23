import { Router } from "express";
import mongoose from "mongoose";
import Analysis from "../models/Analysis.js";

const router = Router();

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const isValidObjectId = mongoose.Types.ObjectId.isValid(id);
    const isMockId = /^[a-zA-Z0-9_-]{1,64}$/.test(id);

    if (!isValidObjectId && !isMockId) {
      return res.status(400).json({ message: "מזהה ניתוח לא תקין" });
    }

    if (isValidObjectId) {
      if (mongoose.connection.readyState !== 1) {
        console.error(
          "DELETE /api/analyses/:id failed: MongoDB not connected, readyState =",
          mongoose.connection.readyState
        );
        return res
          .status(503)
          .json({ message: "מסד הנתונים אינו מחובר כרגע" });
      }

      const deleted = await Analysis.findByIdAndDelete(id);
      if (!deleted) {
        return res.status(404).json({ message: "הניתוח לא נמצא" });
      }
      return res.status(200).json({ ok: true, id, source: "mongodb" });
    }

    return res.status(200).json({ ok: true, id, source: "mock" });
  } catch (err) {
    console.error("DELETE /api/analyses/:id error:", err);

    if (err?.name === "CastError") {
      return res.status(400).json({ message: "מזהה ניתוח לא תקין" });
    }

    return res.status(500).json({ message: "שגיאה במחיקת הניתוח" });
  }
});

export default router;