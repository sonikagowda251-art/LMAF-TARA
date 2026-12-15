
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../Contexts/AuthContext";

export default function Login() {
  const navigate = useNavigate();
  const { login, signup, loginAsGuest } = useAuth();

  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (k, v) =>
    setForm((f) => ({ ...f, [k]: v }));

  // Login and registration
  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      let res;

      if (mode === "login") {
        res = await login({
          email: form.email,
          password: form.password,
        });
      } else {
        if (!form.name.trim()) {
          setError("Please enter your name");
          return;
        }

        if (!/^\d{10}$/.test(form.phone)) {
          setError("Enter a valid 10-digit mobile number");
          return;
        }

        if (form.password.length < 6) {
          setError("Password must be at least 6 characters");
          return;
        }

        res = await signup(form);
      }

      if (!res.ok) {
        setError(res.message);
        return;
      }

      navigate("/");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Guest login
  const guest = () => {
    loginAsGuest();
    navigate("/");
  };

  return (
    <div className="fk-auth fk-page">
      <div className="fk-auth-card">
        <aside className="fk-auth-info">
          <h2>
            {mode === "login"
              ? "Login"
              : "Looks like you're new here!"}
          </h2>

          <p>
            {mode === "login"
              ? "Get access to your orders, wishlist and recommendations."
              : "Sign up to start your LMAF TARA journey."}
          </p>

          <div className="fk-auth-art">🛍️</div>
        </aside>

        <div className="fk-auth-form">
          {error && <p className="fk-alert">{error}</p>}

          <form onSubmit={submit}>
            {mode === "signup" && (
              <div className="fk-field">
                <input
                  placeholder="Full Name"
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  required
                />
              </div>
            )}

            <div className="fk-field">
              <input
                type="email"
                placeholder="Email Address"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                required
              />
            </div>

            {mode === "signup" && (
              <div className="fk-field">
                <input
                  type="tel"
                  placeholder="10-digit Mobile Number"
                  value={form.phone}
                  onChange={(e) =>
                    set(
                      "phone",
                      e.target.value.replace(/\D/g, "").slice(0, 10)
                    )
                  }
                  required
                />
              </div>
            )}

            <div className="fk-field">
              <input
                type="password"
                placeholder="Password"
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                required
                minLength={mode === "signup" ? 6 : undefined}
              />
            </div>

            <p className="fk-muted fk-auth-terms">
              By continuing, you agree to LMAF TARA's Terms of Use
              and Privacy Policy.
            </p>

            <button
              type="submit"
              className="fk-btn fk-btn-buy fk-auth-btn"
              disabled={loading}
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Login"
                  : "Create Account"}
            </button>

            <button
              type="button"
              className="fk-btn fk-btn-ghost fk-auth-otp"
            >
              Request OTP (demo)
            </button>
          </form>

          <button
            type="button"
            className="fk-link"
            onClick={guest}
          >
            Continue as Guest
          </button>

          <div className="fk-auth-switch">
            New customer?{" "}
            <button
              type="button"
              className="fk-link"
              onClick={() => {
                setMode(mode === "login" ? "signup" : "login");
                setError("");
              }}
            >
              {mode === "login" ? "Register" : "Login instead"}
            </button>
          </div>

          <p className="fk-auth-home">
            <Link to="/">← Back to home</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
