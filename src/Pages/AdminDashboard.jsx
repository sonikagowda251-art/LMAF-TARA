
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../Contexts/AuthContext";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const statusColors = {
  Pending: "#d69e2e",
  Confirmed: "#3182ce",
  Shipped: "#805ad5",
  Delivered: "#38a169",
  Cancelled: "#e53e3e",
};

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [updating, setUpdating] = useState("");

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("fk_token");

      const res = await fetch(`${API}/admin/orders`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Unable to load orders");
      }

      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message || "Unable to connect to server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const updateStatus = async (orderId, status) => {
    try {
      setUpdating(orderId);
      setError("");

      const token = localStorage.getItem("fk_token");

      const res = await fetch(
        `${API}/admin/orders/${orderId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Status update failed");
      }

      await fetchOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdating("");
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const customerName =
        order.user?.name ||
        order.shippingAddress?.fullName ||
        "";

      const matchesSearch =
        order._id?.toLowerCase().includes(search.toLowerCase()) ||
        customerName.toLowerCase().includes(search.toLowerCase()) ||
        order.user?.email?.toLowerCase().includes(search.toLowerCase());

      const matchesFilter =
        filter === "All" ||
        (filter === "Processing" && order.status === "Confirmed") ||
        (filter === "Out for Delivery" && order.status === "Shipped") ||
        order.status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [orders, search, filter]);

  const activeOrders = orders.filter(
    (order) => order.status !== "Cancelled"
  );

  const totalValue = activeOrders.reduce(
    (sum, order) => sum + Number(order.totalPrice || 0),
    0
  );

  const handleLogout = () => {
    logout();
    navigate("/admin/login");
  };

  const formatDate = (date) => {
    if (!date) return "N/A";
    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const money = (amount) =>
    `₹${Number(amount || 0).toLocaleString("en-IN")}`;

  const buttonStyle = {
    border: "none",
    borderRadius: "6px",
    padding: "9px 13px",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: 600,
    margin: "3px",
  };

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h2 style={styles.logo}>LMAF TARA</h2>
          <span style={styles.subtitle}>ADMIN MANAGEMENT</span>
        </div>

        <div style={styles.headerRight}>
          <span>Welcome, {user?.name || "Admin"}</span>
          <button style={styles.logout} onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <main style={styles.main}>
        <div style={styles.heading}>
          <div>
            <h1>Order Dashboard</h1>
            <p>Manage and monitor customer orders.</p>
          </div>

          <button style={styles.refresh} onClick={fetchOrders}>
            Refresh Orders
          </button>
        </div>

        {error && (
          <div style={styles.error}>
            {error}
            <button onClick={() => setError("")} style={styles.closeError}>
              ×
            </button>
          </div>
        )}

        <section style={styles.stats}>
          <Stat title="Total Orders" value={orders.length} />
          <Stat
            title="Pending"
            value={orders.filter((o) => o.status === "Pending").length}
          />
          <Stat
            title="Processing"
            value={orders.filter((o) => o.status === "Confirmed").length}
          />
          <Stat
            title="Out for Delivery"
            value={orders.filter((o) => o.status === "Shipped").length}
          />
          <Stat title="Order Value" value={money(totalValue)} />
        </section>

        <section style={styles.orderSection}>
          <div style={styles.orderHeading}>
            <h2>Customer Orders</h2>
            <span>{filteredOrders.length} orders</span>
          </div>

          <input
            style={styles.search}
            placeholder="Search by order ID, customer name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div style={styles.filters}>
            {[
              "All",
              "Pending",
              "Processing",
              "Out for Delivery",
              "Delivered",
              "Cancelled",
            ].map((item) => (
              <button
                key={item}
                onClick={() => setFilter(item)}
                style={{
                  ...styles.filterButton,
                  ...(filter === item ? styles.activeFilter : {}),
                }}
              >
                {item}
              </button>
            ))}
          </div>

          {loading ? (
            <p style={styles.message}>Loading customer orders...</p>
          ) : filteredOrders.length === 0 ? (
            <p style={styles.message}>No orders found.</p>
          ) : (
            <div style={styles.orderList}>
              {filteredOrders.map((order) => (
                <article key={order._id} style={styles.card}>
                  <div style={styles.cardTop}>
                    <div>
                      <strong>Order #{order._id.slice(-8).toUpperCase()}</strong>
                      <p style={styles.muted}>
                        Placed on {formatDate(order.createdAt)}
                      </p>
                    </div>

                    <span
                      style={{
                        ...styles.status,
                        background:
                          statusColors[order.status] || "#718096",
                      }}
                    >
                      {order.status}
                    </span>
                  </div>

                  <div style={styles.customer}>
                    <strong>
                      {order.user?.name ||
                        order.shippingAddress?.fullName ||
                        "Customer"}
                    </strong>
                    <p>{order.user?.email || "Email unavailable"}</p>
                    <p>
                      {order.shippingAddress?.phone ||
                        order.user?.phone ||
                        "Phone unavailable"}
                    </p>
                  </div>

                  <div style={styles.items}>
                    {order.orderItems?.map((item, index) => (
                      <div key={index} style={styles.item}>
                        {item.image && (
                          <img
                            src={item.image}
                            alt={item.name}
                            style={styles.productImage}
                          />
                        )}

                        <div>
                          <strong>{item.name}</strong>
                          <p style={styles.muted}>
                            Quantity: {item.quantity} | Size:{" "}
                            {item.size || "N/A"}
                          </p>
                        </div>

                        <strong>{money(item.price * item.quantity)}</strong>
                      </div>
                    ))}
                  </div>

                  <div style={styles.delivery}>
                    <strong>Delivery Address</strong>
                    <p>
                      {[
                        order.shippingAddress?.address,
                        order.shippingAddress?.city,
                        order.shippingAddress?.state,
                        order.shippingAddress?.postalCode,
                      ]
                        .filter(Boolean)
                        .join(", ") || "Address unavailable"}
                    </p>
                  </div>

                  <div style={styles.cardBottom}>
                    <div>
                      <strong>Total: {money(order.totalPrice)}</strong>
                      <p style={styles.muted}>
                        Payment: {order.paymentMethod || "N/A"} (
                        {order.paymentStatus || "N/A"})
                      </p>
                    </div>

                    <div style={styles.actions}>
                      {order.status === "Pending" && (
                        <>
                          <button
                            style={{
                              ...buttonStyle,
                              background: "#3182ce",
                              color: "white",
                            }}
                            disabled={updating === order._id}
                            onClick={() =>
                              updateStatus(order._id, "Confirmed")
                            }
                          >
                            Accept
                          </button>

                          <button
                            style={{
                              ...buttonStyle,
                              background: "#e53e3e",
                              color: "white",
                            }}
                            disabled={updating === order._id}
                            onClick={() =>
                              updateStatus(order._id, "Cancelled")
                            }
                          >
                            Reject
                          </button>
                        </>
                      )}

                      {order.status === "Confirmed" && (
                        <button
                          style={{
                            ...buttonStyle,
                            background: "#805ad5",
                            color: "white",
                          }}
                          disabled={updating === order._id}
                          onClick={() =>
                            updateStatus(order._id, "Shipped")
                          }
                        >
                          Mark Shipped
                        </button>
                      )}

                      {order.status === "Shipped" && (
                        <button
                          style={{
                            ...buttonStyle,
                            background: "#38a169",
                            color: "white",
                          }}
                          disabled={updating === order._id}
                          onClick={() =>
                            updateStatus(order._id, "Delivered")
                          }
                        >
                          Mark Delivered
                        </button>
                      )}

                      {updating === order._id && (
                        <span style={styles.muted}>Updating...</span>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function Stat({ title, value }) {
  return (
    <div style={styles.stat}>
      <p>{title}</p>
      <h2>{value}</h2>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f5f3ed",
    color: "#182330",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    background: "#131d28",
    color: "white",
    padding: "20px 5%",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "15px",
  },
  logo: { margin: 0, color: "#d1a542", letterSpacing: "2px" },
  subtitle: { fontSize: "10px", letterSpacing: "2px" },
  headerRight: { display: "flex", alignItems: "center", gap: "18px" },
  logout: {
    background: "#d1a542",
    border: 0,
    padding: "10px 18px",
    borderRadius: "5px",
    cursor: "pointer",
    fontWeight: 600,
  },
  main: { maxWidth: "1250px", margin: "auto", padding: "35px 20px" },
  heading: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "15px",
    marginBottom: "25px",
  },
  refresh: {
    padding: "12px 18px",
    background: "#131d28",
    color: "white",
    border: 0,
    borderRadius: "5px",
    cursor: "pointer",
  },
  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "15px",
    marginBottom: "30px",
  },
  stat: {
    background: "white",
    padding: "20px",
    borderRadius: "9px",
    boxShadow: "0 2px 8px #0000000d",
  },
  orderSection: {
    background: "white",
    padding: "22px",
    borderRadius: "10px",
  },
  orderHeading: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
  },
  search: {
    width: "100%",
    boxSizing: "border-box",
    padding: "14px",
    border: "1px solid #ddd",
    borderRadius: "6px",
    margin: "15px 0",
  },
  filters: { display: "flex", flexWrap: "wrap", gap: "8px" },
  filterButton: {
    border: "1px solid #ddd",
    background: "white",
    padding: "9px 13px",
    borderRadius: "20px",
    cursor: "pointer",
  },
  activeFilter: {
    background: "#131d28",
    color: "white",
    borderColor: "#131d28",
  },
  orderList: { display: "grid", gap: "18px", marginTop: "20px" },
  card: {
    border: "1px solid #e5e5e5",
    borderRadius: "9px",
    padding: "20px",
  },
  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "10px",
  },
  status: {
    color: "white",
    padding: "7px 12px",
    borderRadius: "20px",
    fontSize: "12px",
  },
  muted: { color: "#777", fontSize: "13px", margin: "5px 0" },
  customer: {
    background: "#f8f8f8",
    padding: "12px",
    marginTop: "15px",
    borderRadius: "6px",
  },
  items: { marginTop: "15px" },
  item: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    borderBottom: "1px solid #eee",
    padding: "10px 0",
    justifyContent: "space-between",
  },
  productImage: {
    width: "55px",
    height: "65px",
    objectFit: "cover",
    borderRadius: "5px",
  },
  delivery: { marginTop: "15px", fontSize: "13px" },
  cardBottom: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
    marginTop: "15px",
    paddingTop: "15px",
    borderTop: "1px solid #eee",
  },
  actions: { display: "flex", flexWrap: "wrap", gap: "5px" },
  message: { padding: "35px", textAlign: "center", color: "#777" },
  error: {
    background: "#fff0f0",
    color: "#b42318",
    padding: "14px",
    borderRadius: "6px",
    marginBottom: "18px",
  },
  closeError: {
    float: "right",
    border: 0,
    background: "transparent",
    cursor: "pointer",
    fontSize: "18px",
  },
};
