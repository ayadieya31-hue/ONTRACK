import React from 'react';
import { Link, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Route guard for the administrator area (role-based access control).
 * The server enforces the same rule with requireAdmin on every /api/admin endpoint.
 */
export default function AdminRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading)
    return (
      <main className="admin-page">
        <p style={{ padding: 32 }} role="status">
          Checking your sign-in…
        </p>
      </main>
    );
  if (!user) return <Navigate to="/login?next=%2Fadmin" replace />;
  if (user.role !== 'admin') {
    return (
      <main className="admin-page">
        <section className="admin-card">
          <p className="admin-eyebrow">ONTRACK ADMIN</p>
          <h1>Admin access required</h1>
          <p>This account is signed in as a student. Sign in with your administrator account to open this page.</p>
          <Link className="admin-action" to="/login?next=%2Fadmin">
            Sign in as admin
          </Link>
          <Link className="admin-back" to="/app">
            Return to your study space
          </Link>
        </section>
      </main>
    );
  }
  return children ?? <Outlet />;
}
