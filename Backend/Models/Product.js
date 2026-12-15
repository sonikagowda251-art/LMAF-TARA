
const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    // Original Google Sheets ID, e.g. sh1, sh2
    sheetProductId: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },

    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
    },

    brand: {
      type: String,
      default: "",
      trim: true,
    },

    description: {
      type: String,
      required: [true, "Product description is required"],
      trim: true,
    },

    price: {
      type: Number,
      required: [true, "Product price is required"],
      min: [0, "Price cannot be negative"],
    },

    mrp: {
      type: Number,
      default: 0,
      min: 0,
    },

    category: {
      type: String,
      required: [true, "Product category is required"],
      enum: ["Men", "Women", "Unisex", "Accessories"],
    },

    department: {
      type: String,
      default: "",
    },

    image: {
      type: String,
      default: "",
    },

    stock: {
      type: Number,
      default: 0,
      min: [0, "Stock cannot be negative"],
      validate: {
        validator: Number.isInteger,
        message: "Stock must be a whole number",
      },
    },

    sizes: {
      type: [String],
      default: ["S", "M", "L", "XL"],
      validate: {
        validator: (sizes) =>
          sizes.every((size) =>
            ["XS", "S", "M", "L", "XL", "XXL", "Free Size"].includes(size)
          ),
        message: "Invalid clothing size",
      },
    },

    tags: {
      type: [String],
      default: [],
    },

    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    collection: {
      type: String,
      enum: [
        "New Arrivals",
        "Winter Collection",
        "Regular Collection",
      ],
      default: "Regular Collection",
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    suppressReservedKeysWarning: true,
  }
);

module.exports = mongoose.model("Product", productSchema);
