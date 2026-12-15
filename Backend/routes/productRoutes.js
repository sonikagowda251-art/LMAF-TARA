
const express = require("express");
const router = express.Router();

const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} = require("../Controllers/productController");

const {
  protect,
  adminOnly,
} = require("../middleware/authMiddleware");

// Public product viewing
router.get("/", getProducts);
router.get("/:id", getProductById);

// Admin-only product management
router.post("/", protect, adminOnly, createProduct);
router.put("/:id", protect, adminOnly, updateProduct);
router.delete("/:id", protect, adminOnly, deleteProduct);

module.exports = router;
