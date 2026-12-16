import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../Contexts/AuthContext";

export default function Login() {
  const navigate = useNavigate();
  const { login, signup, loginAsGuest, requestPasswordReset, resetPasswordWithOTP } = useAuth();

  const [mode, setMode] = useState("login");
  const [resetStep, setResetStep] = useState("email");
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      let res;
      if (mode === "forgot") {
        if (resetStep === "email") {
          res = await requestPasswordReset({ email: form.email });
          if (!res.ok) { setError(res.message); return; }
          setNotice(res.message || "If this email is registered, an OTP has been sent.");
          setResetStep("otp");
          return;
        }
        if (!/^\\d{6}$/.test(otp)) {
          setError("Enter the 6-digit OTP sent to your email.");
          return;
        }
        if (newPassword.length < 8) {
          setError("New password must be at least 8 characters.");
          return;
        }
        res = await resetPasswordWithOTP({ email: form.email, otp, newPassword });
        if (!res.ok) { setError(res.message); return; }
        setMode("login");
        setResetStep("email");
        setOtp("");
        setNewPassword("");
        setNotice(res.message || "Password reset successfully. Please log in.");
        return;
      }

      if (mode === "login") {
        res = await login({ email: form.email, password: form.password });
      } else {
        if (!form.name.trim()) { setError("Please enter your name"); return; }
        if (!/^\\d{10}$/.test(form.phone)) { setError("Enter a valid 10-digit mobile number"); return; }
        if (form.password.length < 6) { setError("Password must be at least 6 characters"); return; }
        res = await signup(form);
      }
      if (!res.ok) { setError(res.message); return; }
      navigate("/");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const guest = () => { loginAsGuest(); navigate("/"); };

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setResetStep("email");
    setError("");
    setNotice("");
    setOtp("");
    setNewPassword("");
  };

  return (
    <div className="fk-auth fk-page">
      <div className="fk-auth-card">
        <aside className="fk-auth-info">
          <h2>{mode === "login" ? "Login" : mode === "signup" ? "Looks like you're new here!" : "Reset Password"}</h2>
          <p>{mode === "login" ? "Get access to your orders, wishlist and recommendations." : mode === "signup" ? "Sign up to start your LMAF TARA journey." : "We'll send a one-time password to your registered email address."}</p>
          <div className="fk-auth-art">🛍️</div>
        </aside>

        <div className="fk-auth-form">
          {error && <p className="fk-alert">{error}</p>}
          {notice && <p className="fk-muted" role="status">{notice}</p>}

          <form onSubmit={submit}>
            {mode === "signup" && (
              <div className="fk-field">
                <input placeholder="Full Name" value={form.name} onChange={(e) => set("name", e.target.value)} required />
              </div>
            )}

            <div className="fk-field">
              <input type="email" placeholder="Email Address" value={form.email} onChange={(e) => set("email", e.target.value)} required />
            </div>

            {mode === "signup" && (
              <div className="fk-field">
                <input type="tel" placeholder="10-digit Mobile Number" value={form.phone} onChange={(e) => set("phone", e.target.value.replace(/\\D/g, "").slice(0, 10))} required />
              </div>
            )}

            {mode === "login" && (
              <div className="fk-field">
                <input type="password" placeholder="Password" value={form.password} onChange={(e) => set("password", e.target.value)} required />
              </div>
            )}

            {mode === "signup" && (
              <div className="fk-field">
                <input type="password" placeholder="Password" value={form.password} onChange={(e) => set("password", e.target.value)} minLength={6} required />
              </div>
            )}

            {mode === "forgot" && resetStep === "otp" && (
              <>
                <div className="fk-field">
                  <input inputMode="numeric" autoComplete="one-time-code" placeholder="6-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\\D/g, "").slice(0, 6))} required />
                </div>
                <div className="fk-field">
                  <input type="password" placeholder="New Password (minimum 8 characters)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} required />
                </div>
              </>
            )}

            {mode !== "forgot" && <p className="fk-muted fk-auth-terms">By continuing, you agree to LMAF TARA's Terms of Use and Privacy Policy.</p>}

            <button type="submit" className="fk-btn fk-btn-buy fk-auth-btn" disabled={loading}>
              {loading ? "Please wait..." : mode === "forgot" ? resetStep === "email" ? "Send OTP" : "Reset Password" : mode === "login" ? "Login" : "Create Account"}
            </button>
          </form>

          {mode === "login" && (
            <button type="button" className="fk-link" onClick={() => changeMode("forgot")}>Forgot Password?</button>
          )}

          {mode === "forgot" && resetStep === "otp" && (
            <button type="button" className="fk-link" onClick={() => { setResetStep("email"); setError(""); setNotice(""); }}>Change email address</button>
          )}

          {mode === "login" && <button type="button" className="fk-link" onClick={guest}>Continue as Guest</button>}

          <div className="fk-auth-switch">
            {mode === "forgot" ? (
              <button type="button" className="fk-link" onClick={() => changeMode("login")}>← Back to Login</button>
            ) : (
              <>New customer?{" "}<button type="button" className="fk-link" onClick={() => changeMode(mode === "login" ? "signup" : "login")}>{mode === "login" ? "Register" : "Login instead"}</button></>
            )}
          </div>

          <p className="fk-auth-home"><Link to="/">← Back to home</Link></p>
        </div>
      </div>
    </div>
  );
}
