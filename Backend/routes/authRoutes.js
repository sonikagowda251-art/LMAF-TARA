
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
const { requestPasswordReset, resetPasswordWithOTP } = require("../Controllers/passwordResetController");

// Public routes
router.post("/forgot-password", requestPasswordReset);
router.post("/reset-password", resetPasswordWithOTP);
router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/admin/login", adminLogin);

// Protected routes
router.get("/profile", protect, getUserProfile);
router.put("/profile", protect, updateUserProfile);
router.put("/change-password", protect, changePassword);

module.exports = router;
