
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  User,
  Package,
  Heart,
  LogIn,
  Pencil,
  X,
  Save,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react";
import { useAuth } from "../Contexts/AuthContext";
import { useOrders } from "../Contexts/OrdersContext";
import { useWishlist } from "../Contexts/WishlistContext";
import { useCart } from "../Contexts/CartContext";
import { formatINR } from "../utils/data";

export default function Account() {
  const { user, logout, updateProfile, changePassword } = useAuth();
  const { myOrders } = useOrders();
  const { items: wished } = useWishlist();
  const { count } = useCart();
  const navigate = useNavigate();

  const [tab, setTab] = useState("profile");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);

  if (!user) {
    return (
      <div className="fk-empty fk-page">
        <h2>You're not logged in</h2>
        <p>Log in to view your profile, orders and wishlist.</p>
        <Link to="/login" className="fk-btn fk-btn-primary">
          Login / Register
        </Link>
      </div>
    );
  }

  const orders = myOrders(user.id);
  const spent = orders
    .filter((o) => o.status !== "Cancelled")
    .reduce((sum, o) => sum + o.amount.total, 0);

  const tabs = [
    { id: "profile", label: "Personal Information", icon: User },
    { id: "orders", label: "My Orders", icon: Package },
    { id: "wishlist", label: "Wishlist", icon: Heart },
  ];

  const startEditing = () => {
    setName(user.name || "");
    setPhone(user.phone || "");
    setMessage("");
    setError(false);
    setEditing(true);
  };

  const cancelEditing = () => {
    setName(user.name || "");
    setPhone(user.phone || "");
    setEditing(false);
    setMessage("");
    setError(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setMessage("");
    setError(false);

    if (name.trim().length < 2) {
      setError(true);
      setMessage("Please enter a valid name.");
      return;
    }

    if (!/^\d{10}$/.test(phone.trim())) {
      setError(true);
      setMessage("Please enter a valid 10-digit phone number.");
      return;
    }

    setSaving(true);
    const result = await updateProfile({
      name: name.trim(),
      phone: phone.trim(),
    });
    setSaving(false);

    if (!result.ok) {
      setError(true);
      setMessage(result.message || "Unable to update profile.");
      return;
    }

    setEditing(false);
    setMessage("Profile updated successfully!");
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordMessage("");
    setPasswordError(false);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError(true);
      setPasswordMessage("Please fill in all password fields.");
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError(true);
      setPasswordMessage("New password must contain at least 6 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(true);
      setPasswordMessage("New password and confirmation do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError(true);
      setPasswordMessage("New password must be different from current password.");
      return;
    }

    setChangingPassword(true);
    const result = await changePassword({
      currentPassword,
      newPassword,
    });
    setChangingPassword(false);

    if (!result.ok) {
      setPasswordError(true);
      setPasswordMessage(result.message || "Unable to change password.");
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordMessage("Password changed successfully!");
  };

  return (
    <div className="fk-account fk-page">
      <aside className="fk-acc-side">
        <div className="fk-acc-user">
          <div className="fk-avatar">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="fk-acc-name">{user.name}</p>
            <p className="fk-muted">
              {user.guest ? "Guest account" : user.email}
            </p>
          </div>
        </div>

        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? "fk-acc-tab on" : "fk-acc-tab"}
            onClick={() => setTab(t.id)}
          >
            <t.icon size={17} /> {t.label}
          </button>
        ))}

        <button
          type="button"
          className="fk-acc-tab logout"
          onClick={() => {
            logout();
            navigate("/");
          }}
        >
          <LogIn size={17} /> Logout
        </button>
      </aside>

      <div className="fk-acc-body">
        {tab === "profile" && (
          <>
            <section className="fk-acc-card">
              <div className="fk-profile-heading">
                <h2>Personal Information</h2>

                {!user.guest && !editing && (
                  <button
                    type="button"
                    className="fk-btn fk-btn-primary"
                    onClick={startEditing}
                  >
                    <Pencil size={16} /> Edit Profile
                  </button>
                )}
              </div>

              {message && (
                <p
                  role="status"
                  style={{ color: error ? "#dc2626" : "#15803d" }}
                >
                  {message}
                </p>
              )}

              {editing ? (
                <form onSubmit={handleSave}>
                  <div className="fk-info-grid">
                    <div>
                      <label htmlFor="profile-name">Name</label>
                      <input
                        id="profile-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        minLength={2}
                        required
                      />
                    </div>

                    <div>
                      <label>Email</label>
                      <p>{user.email || "—"}</p>
                      <small>Email cannot be changed here.</small>
                    </div>

                    <div>
                      <label htmlFor="profile-phone">Phone</label>
                      <input
                        id="profile-phone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={phone}
                        onChange={(e) =>
                          setPhone(
                            e.target.value.replace(/\D/g, "").slice(0, 10)
                          )
                        }
                        required
                      />
                    </div>

                    <div>
                      <label>Account Type</label>
                      <p>Registered</p>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      gap: "12px",
                      marginTop: "20px",
                    }}
                  >
                    <button
                      type="submit"
                      className="fk-btn fk-btn-primary"
                      disabled={saving}
                    >
                      <Save size={16} />
                      {saving ? "Saving..." : "Save Changes"}
                    </button>

                    <button
                      type="button"
                      className="fk-btn"
                      onClick={cancelEditing}
                      disabled={saving}
                    >
                      <X size={16} /> Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="fk-info-grid">
                  <div>
                    <label>Name</label>
                    <p>{user.name}</p>
                  </div>
                  <div>
                    <label>Email</label>
                    <p>{user.email || "—"}</p>
                  </div>
                  <div>
                    <label>Phone</label>
                    <p>{user.phone || "—"}</p>
                  </div>
                  <div>
                    <label>Account Type</label>
                    <p>{user.guest ? "Guest" : "Registered"}</p>
                  </div>
                </div>
              )}

              <div className="fk-acc-stats">
                <div className="fk-stat">
                  <b>{orders.length}</b>
                  <span>Orders</span>
                </div>
                <div className="fk-stat">
                  <b>₹{formatINR(spent)}</b>
                  <span>Total spent</span>
                </div>
                <div className="fk-stat">
                  <b>{wished.length}</b>
                  <span>Wishlist</span>
                </div>
                <div className="fk-stat">
                  <b>{count}</b>
                  <span>In cart</span>
                </div>
              </div>
            </section>

            {!user.guest && (
              <section
                className="fk-acc-card"
                style={{ marginTop: "24px" }}
              >
                <div className="fk-profile-heading">
                  <h2>
                    <Lock
                      size={20}
                      style={{
                        display: "inline",
                        verticalAlign: "middle",
                        marginRight: "8px",
                      }}
                    />
                    Change Password
                  </h2>
                </div>

                <p className="fk-muted">
                  Update your account password securely.
                </p>

                {passwordMessage && (
                  <p
                    role="status"
                    style={{
                      color: passwordError ? "#dc2626" : "#15803d",
                    }}
                  >
                    {passwordMessage}
                  </p>
                )}

                <form
                  onSubmit={handleChangePassword}
                  style={{ maxWidth: "480px" }}
                >
                  <div style={{ marginTop: "16px" }}>
                    <label htmlFor="current-password">
                      Current Password
                    </label>
                    <div style={{ position: "relative" }}>
                      <input
                        id="current-password"
                        type={showPasswords ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) =>
                          setCurrentPassword(e.target.value)
                        }
                        autoComplete="current-password"
                        required
                        style={{ width: "100%", paddingRight: "45px" }}
                      />
                      <button
                        type="button"
                        aria-label={
                          showPasswords ? "Hide passwords" : "Show passwords"
                        }
                        onClick={() => setShowPasswords(!showPasswords)}
                        style={{
                          position: "absolute",
                          right: "12px",
                          top: "50%",
                          transform: "translateY(-50%)",
                          border: "none",
                          background: "transparent",
                          cursor: "pointer",
                        }}
                      >
                        {showPasswords ? (
                          <EyeOff size={18} />
                        ) : (
                          <Eye size={18} />
                        )}
                      </button>
                    </div>
                  </div>

                  <div style={{ marginTop: "16px" }}>
                    <label htmlFor="new-password">New Password</label>
                    <input
                      id="new-password"
                      type={showPasswords ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      minLength={6}
                      autoComplete="new-password"
                      required
                      style={{ width: "100%" }}
                    />
                  </div>

                  <div style={{ marginTop: "16px" }}>
                    <label htmlFor="confirm-password">
                      Confirm New Password
                    </label>
                    <input
                      id="confirm-password"
                      type={showPasswords ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      minLength={6}
                      autoComplete="new-password"
                      required
                      style={{ width: "100%" }}
                    />
                  </div>

                  <button
                    type="submit"
                    className="fk-btn fk-btn-primary"
                    disabled={changingPassword}
                    style={{ marginTop: "20px" }}
                  >
                    <Lock size={16} />
                    {changingPassword
                      ? "Changing Password..."
                      : "Change Password"}
                  </button>
                </form>
              </section>
            )}
          </>
        )}

        {tab === "orders" && (
          <section className="fk-acc-card">
            <h2>My Orders</h2>
            {orders.length === 0 ? (
              <p className="fk-muted">
                No orders yet. <Link to="/search">Start shopping →</Link>
              </p>
            ) : (
              <ul className="fk-acc-orders">
                {orders.map((o) => (
                  <li key={o.id}>
                    <div>
                      <b>{o.id}</b>
                      <p className="fk-muted">
                        {o.items.length} item(s) ·{" "}
                        {new Date(o.date).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    <span
                      className={
                        o.status === "Cancelled"
                          ? "fk-status cancel"
                          : o.status === "Delivered"
                            ? "fk-status done"
                            : "fk-status"
                      }
                    >
                      {o.status}
                    </span>
                    <b>₹{formatINR(o.amount.total)}</b>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {tab === "wishlist" && (
          <section className="fk-acc-card">
            <h2>Wishlist</h2>
            {wished.length === 0 ? (
              <p className="fk-muted">
                Your wishlist is empty.{" "}
                <Link to="/search">Browse products →</Link>
              </p>
            ) : (
              <>
                <p className="fk-muted">
                  {wished.length} saved item(s).
                </p>
                <Link to="/wishlist" className="fk-btn fk-btn-primary">
                  View full wishlist
                </Link>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
