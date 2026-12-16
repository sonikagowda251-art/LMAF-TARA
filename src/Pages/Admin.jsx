
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  RefreshCw,
  Link2,
  Trash2,
  AlertTriangle,
  ClipboardCopy,
  Table2,
  Database,
  Pencil,
  Save,
  X,
  Search,
} from "lucide-react";

import {
  getSheetUrl,
  setSheetUrl,
  validateSheetUrl,
  fetchSheetProducts,
  isSheetsConfigured,
} from "../utils/sheets";

import {
  fetchProducts,
  getCatalogSource,
} from "../utils/data";

const API =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const CSV_TEMPLATE =
  "id,name,brand,season,gender,price,mrp,sizes,stock,image,tags,description,rating\n" +
  'nw1,Women Chikankari Kurti,Muses,Spring,Women,1499,2599,XS/S/M/L,30,https://drive.google.com/file/d/XXXX/view,"New Arrivals",Chikankari cotton kurti,4.4';

const SEASONS_HELP = "winter | summer | rainy | spring";
const GENDER_HELP = "men | women | unisex";
const TAGS_HELP =
  "New Arrivals, Bestseller, Deal of the Day (comma separated)";

export default function Admin() {
  const navigate = useNavigate();

  const [url, setUrl] = useState(getSheetUrl());
  const [status, setStatus] = useState({
    type: "",
    message: "",
  });

  const [busy, setBusy] = useState(false);

  // Google Sheets catalogue
  const [items, setItems] = useState([]);
  const [source, setSource] = useState("");

  // MongoDB product management
  const [mongoItems, setMongoItems] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [editForm, setEditForm] = useState({
    name: "",
    description: "",
    price: "",
    category: "Women",
    collection: "Regular Collection",
    image: "",
    stock: 0,
    sizes: "S, M, L, XL",
    isActive: true,
  });

  // Load catalogues when the admin page opens
  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        const list = await fetchProducts();

        if (!active) return;

        setItems(list);

        const catalogSource = getCatalogSource();

        setSource(
          catalogSource === "sheets"
            ? "Google Sheets"
            : catalogSource === "api"
              ? "MongoDB"
              : "Built-in demo catalog"
        );
      } catch (error) {
        console.error("Catalog loading error:", error);
      }

      if (active) {
        try {
          await loadMongoProducts();
        } catch (error) {
          console.error("MongoDB product loading error:", error);
        }
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, []);

  // Load products from MongoDB using the protected admin route
  async function loadMongoProducts() {
    const token = localStorage.getItem("fk_token");

    if (!token) {
      throw new Error("Please log in as an administrator.");
    }

    const response = await fetch(`${API}/admin/products`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to load MongoDB products."
      );
    }

    const products = Array.isArray(data)
      ? data
      : Array.isArray(data.products)
        ? data.products
        : Array.isArray(data.data)
          ? data.data
          : [];

    setMongoItems(products);

    return products;
  }

  // Refresh the Google Sheets / website catalogue
  async function loadCatalog() {
    try {
      const list = isSheetsConfigured()
        ? await fetchSheetProducts(true) || []
        : await fetchProducts(true);

      setItems(list);

      const catalogSource = isSheetsConfigured()
        ? "sheets"
        : getCatalogSource();

      setSource(
        catalogSource === "sheets"
          ? "Google Sheets"
          : catalogSource === "api"
            ? "MongoDB"
            : "Built-in demo catalog"
      );
    } catch (error) {
      console.error("Catalog loading error:", error);

      setStatus({
        type: "error",
        message: "Unable to refresh the product catalogue.",
      });
    }
  }

  // Connect Google Sheets
  async function handleSave() {
    setStatus({
      type: "",
      message: "",
    });

    setBusy(true);

    try {
      const result = await validateSheetUrl(url);

      if (!result.ok) {
        setStatus({
          type: "error",
          message:
            "Could not read products. Check that the sheet is published as CSV.",
        });
        return;
      }

      setStatus({
        type: "success",
        message: `Linked. ${result.count} products loaded from your sheet.`,
      });

      await loadCatalog();
    } catch (error) {
      setStatus({
        type: "error",
        message:
          error.message || "Unable to connect to Google Sheets.",
      });
    } finally {
      setBusy(false);
    }
  }

  // Unlink Google Sheets
  function handleClear() {
    setSheetUrl("");
    setUrl("");

    setStatus({
      type: "success",
      message:
        "Sheet unlinked. The site will use its available catalogue fallback.",
    });

    loadCatalog();
  }

  // Refresh Google Sheets
  async function handleRefresh() {
    setBusy(true);

    setStatus({
      type: "",
      message: "",
    });

    try {
      await loadCatalog();

      if (getCatalogSource() === "sheets") {
        setStatus({
          type: "success",
          message: "Latest products fetched from Google Sheets.",
        });
      } else {
        setStatus({
          type: "error",
          message: "Google Sheets is not currently connected.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  // Synchronize Google Sheets products into MongoDB
  async function handleSync() {
    setBusy(true);

    setStatus({
      type: "",
      message: "",
    });

    try {
      if (getCatalogSource() !== "sheets") {
        setStatus({
          type: "error",
          message:
            "Connect Google Sheets before synchronizing products.",
        });
        return;
      }

      // Sync directly from the sheet. fetchProducts() intentionally filters
      // out sheet rows that do not yet have matching MongoDB records.
      const products = await fetchSheetProducts(true) || [];

      if (!products.length) {
        setStatus({
          type: "error",
          message: "No products found in Google Sheets.",
        });
        return;
      }

      const token = localStorage.getItem("fk_token");

      if (!token) {
        throw new Error(
          "Please log in as an administrator again."
        );
      }

      const payload = products.map((p) => ({
        sheetProductId: String(p._id || p.id || ""),
        name: p.name,
        brand: p.brand || "",
        description: p.description || p.name,
        price: Number(p.price),
        mrp: Number(p.mrp ?? p.price),
        category: p.category,
        department: p.department || p.season || "",
        image: p.image || "",
        stock: Number(p.stock ?? 0),
        sizes: Array.isArray(p.sizes)
          ? p.sizes
          : String(p.sizes || "")
              .split("/")
              .filter(Boolean),
        tags: Array.isArray(p.tags)
          ? p.tags
          : String(p.tags || "")
              .split(",")
              .map((tag) => tag.trim())
              .filter(Boolean),
        rating: Number(p.rating ?? 0),
      }));

      const response = await fetch(
        `${API}/admin/products/sync`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            products: payload,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Product synchronization failed."
        );
      }

      // Reload MongoDB products to get their real MongoDB IDs
      await loadMongoProducts();

      setStatus({
        type: "success",
        message: `Synchronization completed. ${
          data.synced ?? 0
        } products synced, ${data.skipped ?? 0} skipped.`,
      });
    } catch (error) {
      console.error("Product sync error:", error);

      setStatus({
        type: "error",
        message:
          error.message || "Unable to synchronize products.",
      });
    } finally {
      setBusy(false);
    }
  }

  // Refresh MongoDB products
  async function handleMongoRefresh() {
    setBusy(true);

    try {
      await loadMongoProducts();

      setStatus({
        type: "success",
        message: "MongoDB products refreshed successfully.",
      });
    } catch (error) {
      setStatus({
        type: "error",
        message: error.message,
      });
    } finally {
      setBusy(false);
    }
  }

  // Open product editor
  function startEditing(product) {
    setEditingId(product._id);

    setEditForm({
      name: product.name || "",
      description: product.description || "",
      price: product.price ?? "",
      category: product.category || "Women",
      collection:
        product.collection || "Regular Collection",
      image: product.image || "",
      stock: product.stock ?? 0,
      sizes: Array.isArray(product.sizes)
        ? product.sizes.join(", ")
        : "",
      isActive: product.isActive !== false,
    });

    setStatus({
      type: "",
      message: "",
    });
  }

  // Update editor fields
  function updateEditField(field, value) {
    setEditForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  // Save product changes to MongoDB
  async function saveProduct() {
    const token = localStorage.getItem("fk_token");

    if (!token) {
      setStatus({
        type: "error",
        message: "Please log in as an administrator.",
      });
      return;
    }

    if (!editForm.name.trim()) {
      setStatus({
        type: "error",
        message: "Product name is required.",
      });
      return;
    }

    if (
      editForm.price === "" ||
      !Number.isFinite(Number(editForm.price)) ||
      Number(editForm.price) < 0
    ) {
      setStatus({
        type: "error",
        message: "Enter a valid product price.",
      });
      return;
    }

    if (
      editForm.stock === "" ||
      !Number.isInteger(Number(editForm.stock)) ||
      Number(editForm.stock) < 0
    ) {
      setStatus({
        type: "error",
        message: "Stock must be a whole number of 0 or more.",
      });
      return;
    }

    const payload = {
      name: editForm.name.trim(),
      description: editForm.description,
      price: Number(editForm.price),
      category: editForm.category,
      collection: editForm.collection,
      image: editForm.image,
      stock: Number(editForm.stock),
      sizes: editForm.sizes
        .split(",")
        .map((size) => size.trim())
        .filter(Boolean),
      isActive: Boolean(editForm.isActive),
    };

    setBusy(true);

    try {
      const response = await fetch(
        `${API}/products/${editingId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Product update failed."
        );
      }

      setEditingId(null);

      await loadMongoProducts();

      setStatus({
        type: "success",
        message: "Product updated successfully in MongoDB.",
      });
    } catch (error) {
      setStatus({
        type: "error",
        message: error.message,
      });
    } finally {
      setBusy(false);
    }
  }

  const filteredMongoItems = mongoItems.filter((product) =>
    (product.name || "")
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
  );

  return (
    <main className="page-container admin-page">
      <section className="page-heading">
        <p className="eyebrow">OWNER TOOL</p>
        <h1>Manage Products</h1>
        <p>
          Manage your product catalogue, Google Sheets
          synchronization and MongoDB stock.
        </p>
      </section>

      <div className="admin-grid">
        {/* GOOGLE SHEETS CONNECTION */}
        <section className="admin-card">
          <h2>
            <Link2 size={18} /> 1. Connect your Google Sheet
          </h2>

          <p className="admin-help">
            Publish your sheet as CSV (File → Share → Publish
            to web → pick the tab → format Comma separated
            values (.csv) → Publish), then paste the link here.
            Saved on this device only.
          </p>

          <label className="admin-label" htmlFor="sheet-url">
            Published CSV link
          </label>

          <input
            id="sheet-url"
            type="url"
            placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?gid=0&single=true&output=csv"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />

          <div className="admin-actions">
            <button
              type="button"
              className="pm-btn pm-btn-gold"
              onClick={handleSave}
              disabled={busy}
            >
              Save &amp; Test
            </button>

            <button
              type="button"
              className="pm-btn pm-btn-dark"
              onClick={handleRefresh}
              disabled={busy}
            >
              <RefreshCw size={16} />
              Refresh from sheet
            </button>

            <button
              type="button"
              className="pm-btn pm-btn-gold"
              onClick={handleSync}
              disabled={busy}
            >
              <Database size={16} />
              Sync to MongoDB
            </button>

            <button
              type="button"
              className="admin-danger"
              onClick={handleClear}
              disabled={busy}
            >
              <Trash2 size={16} />
              Unlink
            </button>
          </div>
        </section>

        {/* SHEET TEMPLATE */}
        <section className="admin-card">
          <h2>
            <ClipboardCopy size={18} /> 2. Sheet columns
          </h2>

          <pre className="admin-code">{CSV_TEMPLATE}</pre>

          <ul className="admin-tips">
            <li>
              <strong>season</strong>: {SEASONS_HELP}
            </li>
            <li>
              <strong>gender</strong>: {GENDER_HELP}
            </li>
            <li>
              <strong>tags</strong>: {TAGS_HELP}
            </li>
            <li>
              <strong>sizes</strong>: use / between sizes,
              e.g. S/M/L/XL
            </li>
            <li>
              <strong>image</strong>: any direct photo URL.
              Google Drive file links are converted automatically.
            </li>
            <li>
              <strong>id</strong>: must be unique for every product
            </li>
            <li>
              Rows without a name or price are skipped safely
            </li>
          </ul>
        </section>

        {/* STATUS MESSAGE */}
        {status.message && (
          <section
            className={`admin-card admin-status admin-status-${status.type}`}
            role="status"
          >
            {status.type === "success" ? (
              <CheckCircle2 size={18} />
            ) : (
              <AlertTriangle size={18} />
            )}
            {status.message}
          </section>
        )}

        {/* GOOGLE SHEETS LIVE CATALOG */}
        <section className="admin-card admin-preview">
          <div className="admin-preview-head">
            <h2>
              <Table2 size={18} /> 3. Live catalog ({items.length}{" "}
              products)
            </h2>

            <span className="admin-source">
              Source: {busy ? "loading…" : source || "—"}
            </span>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Season</th>
                  <th>Gender</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Tags</th>
                </tr>
              </thead>

              <tbody>
                {items.map((product) => (
                  <tr key={product._id}>
                    <td>{product._id}</td>

                    <td>
                      <button
                        type="button"
                        className="admin-link"
                        onClick={() =>
                          navigate(`/product/${product._id}`)
                        }
                      >
                        {product.name}
                      </button>
                    </td>

                    <td>
                      {product.department ||
                        product.season ||
                        "—"}
                    </td>

                    <td>{product.category || "—"}</td>
                    <td>₹{product.price}</td>
                    <td>{product.stock}</td>
                    <td>
                      {product.tags?.join(", ") || "—"}
                    </td>
                  </tr>
                ))}

                {items.length === 0 && (
                  <tr>
                    <td colSpan="7">
                      No catalogue products found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* MONGODB PRODUCT MANAGEMENT */}
        <section className="admin-card admin-preview">
          <div className="admin-preview-head">
            <h2>
              <Database size={18} /> 4. MongoDB Product Management
            </h2>

            <span className="admin-source">
              {mongoItems.length} products
            </span>
          </div>

          <p className="admin-help">
            These are the actual MongoDB records. Edit these
            products to update the database.
          </p>

          <div className="admin-actions">
            <input
              type="search"
              placeholder="Search product name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />

            <button
              type="button"
              className="pm-btn pm-btn-dark"
              onClick={handleMongoRefresh}
              disabled={busy}
            >
              <RefreshCw size={16} />
              Refresh MongoDB
            </button>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredMongoItems.map((product) => (
                  <tr key={product._id}>
                    <td>{product.name}</td>
                    <td>₹{product.price}</td>
                    <td>{product.stock}</td>
                    <td>
                      {product.isActive === false
                        ? "Inactive"
                        : "Active"}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="admin-link"
                        onClick={() => startEditing(product)}
                      >
                        <Pencil size={15} />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredMongoItems.length === 0 && (
                  <tr>
                    <td colSpan="5">
                      {mongoItems.length === 0
                        ? "No MongoDB products found. Sync your Google Sheet first."
                        : "No matching products found."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* PRODUCT EDIT FORM */}
          {editingId && (
            <div className="admin-edit-form">
              <h3>Edit Product</h3>

              <label>Product Name</label>
              <input
                type="text"
                value={editForm.name}
                onChange={(e) =>
                  updateEditField("name", e.target.value)
                }
              />

              <label>Description</label>
              <textarea
                rows="3"
                value={editForm.description}
                onChange={(e) =>
                  updateEditField(
                    "description",
                    e.target.value
                  )
                }
              />

              <label>Price (₹)</label>
              <input
                type="number"
                min="0"
                value={editForm.price}
                onChange={(e) =>
                  updateEditField("price", e.target.value)
                }
              />

              <label>Category</label>
              <select
                value={editForm.category}
                onChange={(e) =>
                  updateEditField("category", e.target.value)
                }
              >
                <option value="Men">Men</option>
                <option value="Women">Women</option>
                <option value="Unisex">Unisex</option>
                <option value="Accessories">Accessories</option>
              </select>

              <label>Collection</label>
              <select
                value={editForm.collection}
                onChange={(e) =>
                  updateEditField(
                    "collection",
                    e.target.value
                  )
                }
              >
                <option value="New Arrivals">
                  New Arrivals
                </option>
                <option value="Winter Collection">
                  Winter Collection
                </option>
                <option value="Regular Collection">
                  Regular Collection
                </option>
              </select>

              <label>Image URL</label>
              <input
                type="text"
                value={editForm.image}
                onChange={(e) =>
                  updateEditField("image", e.target.value)
                }
              />

              <label>Stock Quantity</label>
              <input
                type="number"
                min="0"
                step="1"
                value={editForm.stock}
                onChange={(e) =>
                  updateEditField("stock", e.target.value)
                }
              />

              <label>Sizes (comma separated)</label>
              <input
                type="text"
                placeholder="S, M, L, XL"
                value={editForm.sizes}
                onChange={(e) =>
                  updateEditField("sizes", e.target.value)
                }
              />

              <label className="admin-active-toggle">
                <input
                  type="checkbox"
                  checked={editForm.isActive}
                  onChange={(e) =>
                    updateEditField(
                      "isActive",
                      e.target.checked
                    )
                  }
                />
                Active product (visible to customers)
              </label>

              <div className="admin-actions">
                <button
                  type="button"
                  className="pm-btn pm-btn-gold"
                  onClick={saveProduct}
                  disabled={busy}
                >
                  <Save size={16} />
                  {busy ? "Saving..." : "Save Changes"}
                </button>

                <button
                  type="button"
                  className="pm-btn pm-btn-dark"
                  onClick={() => setEditingId(null)}
                  disabled={busy}
                >
                  <X size={16} />
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
