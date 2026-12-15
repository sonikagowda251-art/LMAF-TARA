
const mongoose = require("mongoose");
const Order = require("../Models/Order");
const Product = require("../Models/Product");

// Get all customer orders (admin only)
const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find({})
      .populate("user", "name email phone")
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Get all orders error:", error.message);

    res.status(500).json({
      message: "Unable to fetch customer orders",
    });
  }
};

// Update order status (admin only)
const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid order ID",
      });
    }

    const allowedStatuses = [
      "Pending",
      "Confirmed",
      "Shipped",
      "Delivered",
      "Cancelled",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid order status",
      });
    }

    const order = await Order.findByIdAndUpdate(
      id,
      { $set: { status } },
      { new: true, runValidators: true }
    ).populate("user", "name email phone");

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    res.status(200).json({
      message: "Order status updated successfully",
      order,
    });
  } catch (error) {
    console.error("Update order status error:", error.message);

    res.status(500).json({
      message: "Unable to update order status",
    });
  }
};

// Sync Google Sheets products into MongoDB (admin only)
const syncSheetProducts = async (req, res) => {
  try {
    const { products } = req.body;

    if (!Array.isArray(products) || products.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No products received for synchronization",
      });
    }

    const results = [];

    for (const item of products) {
      const sheetProductId = String(
        item.sheetProductId || item._id || item.id || ""
      ).trim();

      if (
        !sheetProductId ||
        !item.name ||
        item.price === undefined
      ) {
        results.push({
          id: sheetProductId || "unknown",
          status: "skipped",
          reason: "Missing product ID, name, or price",
        });

        continue;
      }

      const price = Number(item.price);
      const stock = Number(item.stock ?? 0);
      const rating = Number(item.rating ?? 0);
      const mrp = Number(item.mrp ?? price);

      if (
        !Number.isFinite(price) ||
        price < 0 ||
        !Number.isInteger(stock) ||
        stock < 0 ||
        !Number.isFinite(rating) ||
        rating < 0 ||
        rating > 5 ||
        !Number.isFinite(mrp) ||
        mrp < 0
      ) {
        results.push({
          id: sheetProductId,
          status: "skipped",
          reason: "Invalid price, stock, MRP, or rating",
        });

        continue;
      }

      const category = [
        "Men",
        "Women",
        "Unisex",
        "Accessories",
      ].includes(item.category)
        ? item.category
        : null;

      if (!category) {
        results.push({
          id: sheetProductId,
          status: "skipped",
          reason: "Invalid product gender/category",
        });

        continue;
      }

      const rawSizes = Array.isArray(item.sizes)
        ? item.sizes
        : String(item.sizes || "")
            .split("/")
            .filter(Boolean);

      const allowedSizes = [
        "XS",
        "S",
        "M",
        "L",
        "XL",
        "XXL",
        "Free Size",
      ];

      const sizes = rawSizes.map((size) =>
        String(size).trim()
      );

      if (
        sizes.some(
          (size) => !allowedSizes.includes(size)
        )
      ) {
        results.push({
          id: sheetProductId,
          status: "skipped",
          reason: "Invalid product size",
        });

        continue;
      }

      const tags = Array.isArray(item.tags)
        ? item.tags
        : String(item.tags || "")
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean);

      const season = String(
        item.department || item.season || ""
      ).trim();

      const collection = tags.includes("New Arrivals")
        ? "New Arrivals"
        : season.toLowerCase() === "winter"
          ? "Winter Collection"
          : "Regular Collection";

      // Fields that can be refreshed from Google Sheets.
      // Stock and active status are intentionally excluded.
      const productData = {
        name: String(item.name).trim(),
        brand: String(item.brand || "").trim(),
        description: String(
          item.description || item.name
        ).trim(),
        price,
        mrp,
        category,
        department: season,
        image: String(item.image || ""),
        sizes,
        tags,
        rating,
        collection,
      };

      // Find the existing MongoDB product first.
      const existingProduct = await Product.findOne({
        sheetProductId,
      });

      if (existingProduct) {
        // Update product information but preserve manually
        // managed stock and active/inactive status.
        await Product.updateOne(
          { _id: existingProduct._id },
          { $set: productData },
          { runValidators: true }
        );
      } else {
        // New products get their initial stock from the sheet.
        await Product.create({
          ...productData,
          sheetProductId,
          stock,
          isActive: true,
        });
      }

      results.push({
        id: sheetProductId,
        status: "synced",
      });
    }

    const synced = results.filter(
      (item) => item.status === "synced"
    ).length;

    const skipped = results.filter(
      (item) => item.status === "skipped"
    ).length;

    res.status(200).json({
      success: true,
      message: "Product synchronization completed",
      total: products.length,
      synced,
      skipped,
      results,
    });
  } catch (error) {
    console.error("Product sync error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to synchronize products",
    });
  }
};

module.exports = {
  getAllOrders,
  updateOrderStatus,
  syncSheetProducts,
};
