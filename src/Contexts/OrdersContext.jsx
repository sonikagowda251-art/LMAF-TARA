
/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { useAuth } from "./AuthContext";

const OrdersContext = createContext(null);

const ORDERS_KEY = "fk_orders";
const API_BASE =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(ORDERS_KEY)) || [];
  } catch {
    return [];
  }
};

const STATUS_FLOW = [
  "Order Placed",
  "Confirmed",
  "Packed",
  "Shipped",
  "Out for Delivery",
  "Delivered",
];

const getToken = () => localStorage.getItem("fk_token");

const normalizeOrder = (order) => {
  const address = order.shippingAddress || order.address || {};
  const orderItems = order.orderItems || order.items || [];

  return {
    id: order._id || order.id,
    userId:
      order.user?._id ||
      order.user?.id ||
      order.user ||
      order.userId ||
      "guest",

    date: order.createdAt || order.date || new Date().toISOString(),

    items: orderItems.map((item) => {
      const product = item.product || {};

      return {
        productId: product._id || item.productId,
        name: product.name || item.name || "Product",
        brand: product.brand || item.brand || "",
        image: product.image || item.image || "",
        size: item.size || "",
        qty: item.quantity || item.qty || 1,
        price: item.price || product.price || 0,
        mrp: item.mrp || product.mrp || item.price || 0,
      };
    }),

    amount: {
      total:
        order.totalPrice ??
        order.amount?.total ??
        0,
      totalPrice:
        order.totalPrice ??
        order.amount?.totalPrice ??
        order.amount?.total ??
        0,
      totalMrp: order.amount?.totalMrp ?? order.totalPrice ?? 0,
      discount: order.amount?.discount ?? 0,
      delivery: order.amount?.delivery ?? 0,
    },

    address: {
      name: address.fullName || address.name || "",
      phone: address.phone || "",
      pincode: address.postalCode || address.pincode || "",
      line1: address.address || address.line1 || "",
      city: address.city || "",
      state: address.state || "",
      type: address.type || "Home",
    },

    payment:
      order.paymentMethod === "COD"
        ? "cod"
        : order.paymentMethod === "ONLINE"
          ? "online"
          : order.payment || "cod",

    status:
      order.status === "Pending"
        ? "Order Placed"
        : order.status || "Order Placed",

    statusHistory: order.statusHistory || [],
  };
};

export function OrdersProvider({ children }) {
  const { user } = useAuth();

  const [orders, setOrders] = useState(load);
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Save local order history.
  useEffect(() => {
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  }, [orders]);

  // Fetch orders belonging to the logged-in customer.
  const fetchMyOrders = useCallback(async () => {
    const token = getToken();

    if (!user || !token) return;

    setOrdersLoading(true);

    try {
      const response = await fetch(`${API_BASE}/orders/my-orders`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load orders");
      }

      const serverOrders = (data.orders || []).map(normalizeOrder);

      setOrders((previous) => {
        const guestOrders = previous.filter(
          (order) => order.userId === "guest"
        );

        return [...serverOrders, ...guestOrders];
      });
    } catch (error) {
      console.error("My orders error:", error);
    } finally {
      setOrdersLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchMyOrders();
  }, [fetchMyOrders]);

  // Create an order using the MongoDB cart.
  const placeOrder = async ({ address, payment }) => {
    const token = getToken();

    if (!user || !token) {
      throw new Error("Please log in before placing an order.");
    }

    const payload = {
      shippingAddress: {
        fullName: address.name,
        phone: address.phone,
        postalCode: address.pincode,
        address: address.line1,
        city: address.city,
        state: address.state,
      },
      paymentMethod: payment === "cod" ? "COD" : "ONLINE",
    };

    const response = await fetch(`${API_BASE}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Order placement failed");
    }

    const createdOrder = normalizeOrder(data.order || data);

    setOrders((previous) => [
      createdOrder,
      ...previous.filter((order) => order.id !== createdOrder.id),
    ]);

    return createdOrder;
  };

  // Refresh customer order history.
  const refreshOrders = fetchMyOrders;

  // These two functions are retained for compatibility with existing UI.
  // Actual order status should be updated by the backend/admin.
  const advanceStatus = () => {
    console.warn("Update order status through the admin dashboard.");
  };

  const cancelOrder = () => {
    console.warn("Order cancellation must be handled by the backend.");
  };

  const myOrders = (userId) =>
    orders.filter(
      (order) =>
        order.userId === userId ||
        (order.userId === "guest" && !userId)
    );

  return (
    <OrdersContext.Provider
      value={{
        orders,
        ordersLoading,
        placeOrder,
        advanceStatus,
        cancelOrder,
        myOrders,
        refreshOrders,
        STATUS_FLOW,
      }}
    >
      {children}
    </OrdersContext.Provider>
  );
}

export function useOrders() {
  const ctx = useContext(OrdersContext);

  if (!ctx) {
    throw new Error("useOrders must be used inside OrdersProvider");
  }

  return ctx;
}
