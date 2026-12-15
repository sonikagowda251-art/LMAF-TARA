
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../Contexts/AuthContext";
import "./AdminLogin.css";

export default function AdminLogin() {
  const { adminLogin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const result = await adminLogin({ email, password });

    setLoading(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    navigate("/admin/dashboard", { replace: true });
  };

  return (
    <div className="admin-login-page">
      <header className="admin-login-header">
        <div className="admin-brand">
          <span>LMAF TARA</span>
          <small>OPERATIONS</small>
        </div>

        <Link to="/" className="admin-back-link">
          ← Back to Storefront
        </Link>
      </header>

      <main className="admin-login-main">
        <section className="admin-login-card">
          <div className="admin-login-heading">
            <span>TIMELESS BY NATURE · STAFF ACCESS</span>
            <h1>Admin Sign In</h1>
            <p>
              Sign in to manage customer order bookings,
              dispatch status, and product inventory.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <label>
              Admin Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@lmaftara.com"
                required
              />
            </label>

            <label>
              Password
              <div className="admin-password-wrap">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </label>

            <label className="admin-remember">
              <input
                type="checkbox"
                checked={keepSignedIn}
                onChange={(e) => setKeepSignedIn(e.target.checked)}
              />
              Keep me signed in on this Bangalore Hub terminal
            </label>

            {error && (
              <p className="admin-login-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="admin-submit-button"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign In to Admin Desk →"}
            </button>
          </form>

          <footer className="admin-login-footer">
            Protected admin access · LMAF TARA
          </footer>
        </section>
      </main>
    </div>
  );
}
