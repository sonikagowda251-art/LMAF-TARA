
const express = require("express");
const router = express.Router();

const {
  getAllOrders,
  updateOrderStatus,
  syncSheetProducts,
} = require("../Controllers/adminOrderController");

const {
  getProducts,
} = require("../Controllers/productController");

const {
  protect,
  adminOnly,
} = require("../middleware/authMiddleware");

// All admin routes require authentication and admin role
router.use(protect, adminOnly);

// Order management
router.get("/orders", getAllOrders);
router.patch("/orders/:id/status", updateOrderStatus);

// MongoDB product management
router.get("/products", getProducts);

// Google Sheets product synchronization
router.post("/products/sync", syncSheetProducts);

module.exports = router;
