
/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

const AuthContext = createContext(null);

const API =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const TOKEN_KEY = "fk_token";
const SESSION_KEY = "fk_session";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY)) || null;
    } catch {
      return null;
    }
  });

  const [authLoading, setAuthLoading] = useState(true);

  // Restore session
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);

    if (!token) {
      setAuthLoading(false);
      return;
    }

    fetch(`${API}/auth/profile`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Session expired");
        setUser(data.user);
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(SESSION_KEY);
        setUser(null);
      })
      .finally(() => {
        setAuthLoading(false);
      });
  }, []);

  // Save session
  useEffect(() => {
    if (user) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  }, [user]);

  const saveSession = (data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
    return { ok: true, user: data.user };
  };

  // Register
  const signup = async ({ name, email, phone, password }) => {
    try {
      const res = await fetch(`${API}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        return { ok: false, message: data.message || "Registration failed" };
      }

      return saveSession(data);
    } catch (error) {
      return { ok: false, message: error.message || "Unable to connect to server" };
    }
  };

  // Customer login
  const login = async ({ email, password }) => {
    try {
      const res = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        return { ok: false, message: data.message || "Login failed" };
      }

      return saveSession(data);
    } catch (error) {
      return { ok: false, message: error.message || "Unable to connect to server" };
    }
  };

  // Admin login
  const adminLogin = async ({ email, password }) => {
    try {
      const res = await fetch(`${API}/auth/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        return { ok: false, message: data.message || "Admin login failed" };
      }

      if (data.user?.role !== "admin") {
        return { ok: false, message: "Admin access denied." };
      }

      return saveSession(data);
    } catch (error) {
      return { ok: false, message: error.message || "Unable to connect to server" };
    }
  };

  // Update profile
  const updateProfile = async ({ name, phone }) => {
    try {
      const token = localStorage.getItem(TOKEN_KEY);

      if (!token) {
        return { ok: false, message: "Please log in again" };
      }

      const res = await fetch(`${API}/auth/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, phone }),
      });

      const data = await res.json();

      if (!res.ok) {
        return { ok: false, message: data.message || "Profile update failed" };
      }

      setUser(data.user);
      return { ok: true, user: data.user };
    } catch (error) {
      return { ok: false, message: error.message || "Unable to update profile" };
    }
  };

  // Change password
  const changePassword = async ({ currentPassword, newPassword }) => {
    try {
      const token = localStorage.getItem(TOKEN_KEY);

      if (!token) {
        return { ok: false, message: "Please log in again" };
      }

      const res = await fetch(`${API}/auth/change-password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await res.json();

      if (!res.ok) {
        return { ok: false, message: data.message || "Password change failed" };
      }

      return { ok: true, message: data.message };
    } catch (error) {
      return { ok: false, message: error.message || "Unable to change password" };
    }
  };

  // Request password reset OTP
  const requestPasswordReset = async ({ email }) => {
    try {
      const res = await fetch(`${API}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      return { ok: res.ok, message: data.message || "Unable to request reset code." };
    } catch (error) {
      return { ok: false, message: error.message || "Unable to connect to server" };
    }
  };

  // Verify OTP and set a new password
  const resetPasswordWithOTP = async ({ email, otp, newPassword }) => {
    try {
      const res = await fetch(`${API}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, newPassword }),
      });
      const data = await res.json();
      return { ok: res.ok, message: data.message || "Unable to reset password." };
    } catch (error) {
      return { ok: false, message: error.message || "Unable to connect to server" };
    }
  };

  // Guest login
  const loginAsGuest = () => {
    localStorage.removeItem(TOKEN_KEY);

    const guest = {
      id: "guest",
      name: "Guest",
      email: "",
      phone: "",
      guest: true,
    };

    setUser(guest);
    return { ok: true };
  };

  // Logout
  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        login,
        adminLogin,
        signup,
        updateProfile,
        changePassword,
        requestPasswordReset,
        resetPasswordWithOTP,
        loginAsGuest,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return ctx;
}
