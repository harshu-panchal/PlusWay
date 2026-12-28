import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import Customer from "../models/Customer.js";
import Admin from "../models/Admin.js";

const router = express.Router();

// @desc    Save FCM token
// @route   POST /api/fcm-tokens/save
// @access  Private
router.post("/save", protect, async (req, res) => {
  try {
    const { fcmtoken, platform = "web" } = req.body;
    if (!fcmtoken || typeof fcmtoken !== "string") {
      return res.status(400).json({ message: "Valid FCM token is required" });
    }

    const user = req.user;
    const role = user.role === "admin" ? "admin" : "customer";
    const Model = role === "admin" ? Admin : Customer;

    const dbUser = await Model.findById(user._id).select("fcmTokens fcmTokenMobile").lean();
    if (!dbUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const field =
      platform === "app" || platform === "mobile" ? "fcmTokenMobile" : "fcmTokens";
    const existing = Array.isArray(dbUser[field]) ? dbUser[field] : [];
    const updated = existing.includes(fcmtoken)
      ? existing
      : [...existing, fcmtoken].slice(-10);

    await Model.updateOne({ _id: user._id }, { $set: { [field]: updated } });

    res.json({ success: true, message: "FCM token saved" });
  } catch (error) {
    console.error("Error saving FCM token:", error);
    res.status(500).json({ message: "Failed to save token" });
  }
});

// Remove FCM token
// @route   DELETE /api/fcm-tokens/remove
// @access  Private
router.delete("/remove", protect, async (req, res) => {
  try {
    const { fcmtoken, platform = "web" } = req.body;
    const user = req.user;
    const role = user.role === "admin" ? "admin" : "customer";
    const Model = role === "admin" ? Admin : Customer;

    const dbUser = await Model.findById(user._id).select("fcmTokens fcmTokenMobile").lean();
    if (!dbUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const field =
      platform === "app" || platform === "mobile" ? "fcmTokenMobile" : "fcmTokens";
    const existing = Array.isArray(dbUser[field]) ? dbUser[field] : [];
    const updated = existing.filter((t) => t !== fcmtoken);

    await Model.updateOne({ _id: user._id }, { $set: { [field]: updated } });
    res.json({ success: true, message: "FCM token removed" });
  } catch (error) {
    console.error("Error removing FCM token:", error);
    res.status(500).json({ message: "Failed to remove token" });
  }
});

export default router;
