
const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser,
  adminLogin,
  getUserProfile,
  updateUserProfile,
  changePassword,
} = require("../Controllers/authController");

const { protect } = require("../middleware/authMiddleware");

// Public routes
router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/admin/login", adminLogin);

// Protected routes
router.get("/profile", protect, getUserProfile);
router.put("/profile", protect, updateUserProfile);
router.put("/change-password", protect, changePassword);

module.exports = router;
