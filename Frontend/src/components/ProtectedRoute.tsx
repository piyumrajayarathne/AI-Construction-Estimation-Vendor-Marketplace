import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { PageSpinner } from "./LoadingState";
import { marketReturn } from "../services/marketplace";

export function ProtectedRoute() {
  const { token, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (token && isLoading) {
    return <PageSpinner label="Checking your session" />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

export function AdminRoute() {
  const { token, isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (token && isLoading) {
    return <PageSpinner label="Checking your session" />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  if ((user?.role ?? "").trim().toLowerCase() !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

export function GuestRoute() {
  const { token, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (token && isLoading) {
    return <PageSpinner label="Checking your session" />;
  }

  if (isAuthenticated) {
    return <Navigate to={marketReturn(location.search) ?? "/dashboard"} replace />;
  }

  return <Outlet />;
}
