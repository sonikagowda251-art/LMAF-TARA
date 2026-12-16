
const STORAGE_KEY = "lmf:catalog-sheet-url";

const SEASON_MAP = {
  winter: "Winter",
  summer: "Summer",
  rainy: "Rainy",
  monsoon: "Rainy",
  spring: "Spring",
};

const GENDER_MAP = {
  men: "Men",
  male: "Men",
  women: "Women",
  female: "Women",
  unisex: "Unisex",
};

let cache = null;

export function getSheetUrl() {
  try {
    return (
      localStorage.getItem(STORAGE_KEY) ||
      import.meta.env.VITE_SHEETS_URL ||
      ""
    );
  } catch {
    return import.meta.env.VITE_SHEETS_URL || "";
  }
}

export function setSheetUrl(url) {
  const clean = (url || "").trim();

  try {
    if (clean) {
      localStorage.setItem(STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Environment variable can still be used.
  }

  cache = null;
}

export function isSheetsConfigured() {
  return Boolean(getSheetUrl());
}

// Convert Google Drive sharing links into image URLs.
export function toImageUrl(raw) {
  const value = String(raw || "").trim();

  if (!value) return "";

  // Already a normal image URL.
  if (
    /\.(jpg|jpeg|png|webp|gif|avif)(\?.*)?$/i.test(value) &&
    !value.includes("drive.google.com")
  ) {
    return value;
  }

  try {
    const url = new URL(value);

    const isGoogleDrive =
      url.hostname === "drive.google.com" ||
      url.hostname === "docs.google.com";

    if (isGoogleDrive) {
      let fileId = "";

      // Format: /file/d/FILE_ID/view
      const pathMatch = url.pathname.match(/\/file\/d\/([^/]+)/);

      if (pathMatch) {
        fileId = pathMatch[1];
      }

      // Format: ?id=FILE_ID
      if (!fileId) {
        fileId = url.searchParams.get("id") || "";
      }

      // Format: /uc/FILE_ID
      if (!fileId) {
        const ucMatch = url.pathname.match(/\/uc\/([^/]+)/);
        if (ucMatch) fileId = ucMatch[1];
      }

      if (fileId) {
        return `https://drive.google.com/thumbnail?id=${encodeURIComponent(
          fileId
        )}&sz=w1000`;
      }
    }
  } catch {
    console.warn("Invalid product image URL:", value);
  }

  return value;
}

// CSV parser supporting commas inside quoted fields.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  const pushField = () => {
    row.push(field);
    field = "";
  };

  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      pushField();
    } else if (char === "\n") {
      pushRow();
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    pushRow();
  }

  return rows.filter((r) =>
    r.some((c) => c.trim() !== "")
  );
}

const num = (value, fallback = 0) => {
  if (value === undefined || value === null) return fallback;

  const text = String(value).trim();
  if (!text) return fallback;

  const parsed = Number(text.replace(/[₹,\s]/g, ""));

  return Number.isFinite(parsed) ? parsed : fallback;
};

function toProduct(record, index) {
  const name = (record.name || "").trim();

  if (!name) return null;

  const price = num(record.price, 0);

  if (price <= 0) return null;

  let mrp = num(record.mrp, 0);

  if (mrp <= price) {
    mrp = Math.round(price * 1.4);
  }

  const seasonKey = (
    record.season ||
    record.department ||
    ""
  ).trim().toLowerCase();

  const genderKey = (
    record.gender ||
    record.category ||
    ""
  ).trim().toLowerCase();

  const sizes = String(record.sizes || "")
    .split(/[/,|;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const tags = String(record.tags || "")
    .split(/[,|;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const rating = num(record.rating, 4.2);

  return {
    _id: (record.id || "").trim() || `sheet-${index + 1}`,
    name,
    brand: (record.brand || "").trim() || "LMAF TARA",
    department: SEASON_MAP[seasonKey] || "Spring",
    category: GENDER_MAP[genderKey] || "Unisex",
    price,
    mrp,
    rating,
    ratingCount: num(record.ratingCount ?? record.reviews, 25),
    reviews: num(record.reviews, 5),
    stock: num(record.stock, 20),
    sizes: sizes.length ? sizes : ["S", "M", "L", "XL"],
    image: toImageUrl(record.image),
    tags,
    description:
      (record.description || "").trim() ||
      `${name} by LMAF TARA.`,
  };
}

export async function fetchSheetProducts(force = false) {
  const url = getSheetUrl();

  if (!url) return null;

  if (cache && !force) return cache;

  try {
    // Always request the latest published CSV instead of reusing a browser cache.
    const refreshUrl = new URL(url);
    refreshUrl.searchParams.set("_refresh", String(Date.now()));
    const res = await fetch(refreshUrl.toString(), {
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Sheet responded ${res.status}`);
    }

    const rows = parseCsv(await res.text());

    if (rows.length < 2) {
      throw new Error("Sheet has no product rows");
    }

    const header = rows[0].map((h) =>
      h.trim().replace(/^\uFEFF/, "").toLowerCase()
    );

    if (!header.includes("name")) {
      throw new Error(
        'Sheet header row must contain a "name" column'
      );
    }

    const records = rows.slice(1).map((cells) => {
      const record = {};

      header.forEach((key, i) => {
        record[key] = (cells[i] ?? "").trim();
      });

      return record;
    });

    const items = records
      .map((record, index) => toProduct(record, index))
      .filter(Boolean);

    if (items.length === 0) {
      throw new Error("No valid product rows found");
    }

    cache = items;
    return items;
  } catch (error) {
    console.warn(
      "Google Sheets catalog unavailable:",
      error.message
    );

    return null;
  }
}

export async function validateSheetUrl(url) {
  const previous = getSheetUrl();

  setSheetUrl(url);

  const items = await fetchSheetProducts(true);

  if (!items) {
    setSheetUrl(previous);
    return { ok: false, count: 0 };
  }

  return { ok: true, count: items.length };
}
