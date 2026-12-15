
/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { deliveryFreeAt } from "../utils/data";
import { useAuth } from "./AuthContext";

const CartContext = createContext(null);

const API_BASE =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const load = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const getToken = () => localStorage.getItem("fk_token");

const normalizeServerItems = (serverItems = []) =>
  serverItems
    .filter((item) => item.product)
    .map((item) => ({
      cartItemId: item._id,
      product:
        typeof item.product === "object" ? item.product : null,
      qty: item.quantity,
      size: item.size,
    }));

export function CartProvider({ children }) {
  const { user, authLoading } = useAuth();

  const [items, setItems] = useState(() => load("fk_cart", []));
  const [cartLoading, setCartLoading] = useState(false);

  const syncingRef = useRef(false);
  const previousUserRef = useRef(null);

  // Keep the guest cart in localStorage only.
  useEffect(() => {
    if (!user && !authLoading) {
      localStorage.setItem("fk_cart", JSON.stringify(items));
    }
  }, [items, user, authLoading]);

  // Transfer guest cart items into MongoDB after login.
  useEffect(() => {
    if (authLoading || !user || syncingRef.current) return;

    const token = getToken();
    if (!token) return;

    const syncCart = async () => {
      syncingRef.current = true;
      setCartLoading(true);

      try {
        let pendingItems = load("fk_cart", []);

        const response = await fetch(`${API_BASE}/cart`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Unable to fetch server cart");
        }

        const data = await response.json();
        let serverItems = normalizeServerItems(data.items || []);

        // Add each guest item to the existing MongoDB cart.
        while (pendingItems.length > 0) {
          const guestItem = pendingItems[0];

          const addResponse = await fetch(`${API_BASE}/cart/add`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              productId: guestItem.product?._id,
              quantity: guestItem.qty,
              size: guestItem.size,
            }),
          });

          if (!addResponse.ok) {
            throw new Error("Unable to transfer a guest cart item");
          }

          const addData = await addResponse.json();
          serverItems = normalizeServerItems(
            addData.cart?.items || []
          );

          // Remove successfully transferred item so it is not
          // transferred again if a later item fails.
          pendingItems = pendingItems.slice(1);
          localStorage.setItem("fk_cart", JSON.stringify(pendingItems));
        }

        localStorage.setItem("fk_cart", JSON.stringify([]));
        setItems(serverItems);
      } catch (error) {
        console.error("Cart synchronization failed:", error);
      } finally {
        syncingRef.current = false;
        setCartLoading(false);
      }
    };

    if (previousUserRef.current !== user.id) {
      previousUserRef.current = user.id;
      syncCart();
    }
  }, [user, authLoading]);

  // Load guest cart after logout.
  useEffect(() => {
    if (!authLoading && !user) {
      setItems(load("fk_cart", []));
      previousUserRef.current = null;
    }
  }, [user, authLoading]);

  const addItem = async (product, qty = 1, size = "Free Size") => {
    if (!user) {
      setItems((prev) => {
        const found = prev.find(
          (item) =>
            item.product._id === product._id && item.size === size
        );

        if (found) {
          return prev.map((item) =>
            item === found
              ? { ...item, qty: Math.min(item.qty + qty, 10) }
              : item
          );
        }

        return [...prev, { product, qty, size }];
      });
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/cart/add`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          productId: product._id,
          quantity: qty,
          size,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to add product");
      }

      setItems(normalizeServerItems(data.cart?.items || []));
    } catch (error) {
      console.error("Add to cart failed:", error);
      alert(error.message);
    }
  };

  const removeItem = async (productId, size) => {
    if (!user) {
      setItems((prev) =>
        prev.filter(
          (item) =>
            !(item.product._id === productId && item.size === size)
        )
      );
      return;
    }

    const item = items.find(
      (entry) =>
        entry.product?._id === productId && entry.size === size
    );

    if (!item?.cartItemId) return;

    try {
      const response = await fetch(
        `${API_BASE}/cart/item/${item.cartItemId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${getToken()}`,
          },
        }
      );

      if (!response.ok) throw new Error("Unable to remove item");

      const data = await response.json();
      setItems(normalizeServerItems(data.cart?.items || []));
    } catch (error) {
      console.error("Remove cart item failed:", error);
      alert(error.message);
    }
  };

  const setQty = async (productId, size, qty) => {
    const quantity = Math.max(1, Math.min(Number(qty), 10));

    if (!user) {
      setItems((prev) =>
        prev.map((item) =>
          item.product._id === productId && item.size === size
            ? { ...item, qty: quantity }
            : item
        )
      );
      return;
    }

    const item = items.find(
      (entry) =>
        entry.product?._id === productId && entry.size === size
    );

    if (!item?.cartItemId) return;

    try {
      const response = await fetch(
        `${API_BASE}/cart/item/${item.cartItemId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken()}`,
          },
          body: JSON.stringify({ quantity }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update quantity");
      }

      setItems(normalizeServerItems(data.cart?.items || []));
    } catch (error) {
      console.error("Update cart quantity failed:", error);
      alert(error.message);
    }
  };

  const clearCart = async () => {
    if (!user) {
      setItems([]);
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/cart/clear`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${getToken()}`,
        },
      });

      if (!response.ok) throw new Error("Unable to clear cart");

      setItems([]);
    } catch (error) {
      console.error("Clear cart failed:", error);
      alert(error.message);
    }
  };

  const count = items.reduce((sum, item) => sum + item.qty, 0);

  const totalPrice = items.reduce(
    (sum, item) => sum + item.product.price * item.qty,
    0
  );

  const totalMrp = items.reduce(
    (sum, item) =>
      sum + (item.product.mrp || item.product.price) * item.qty,
    0
  );

  const discount = totalMrp - totalPrice;

  const delivery =
    items.length === 0 || totalPrice >= deliveryFreeAt ? 0 : 40;

  const total = totalPrice + delivery;

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        setQty,
        clearCart,
        count,
        totalPrice,
        totalMrp,
        discount,
        delivery,
        total,
        cartLoading,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);

  if (!ctx) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return ctx;
}
