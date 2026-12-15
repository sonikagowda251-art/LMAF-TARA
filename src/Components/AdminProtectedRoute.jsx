
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../Contexts/AuthContext";

export default function AdminProtectedRoute() {
  const { user, authLoading } = useAuth();

  if (authLoading) {
    return <div className="admin-loading">Checking admin access...</div>;
  }

  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }

  if (user.role !== "admin") {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
