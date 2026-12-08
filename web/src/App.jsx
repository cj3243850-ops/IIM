import React, { useState } from 'react';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';

export default function App() {
  const [adminUser, setAdminUser] = useState(() => {
    try {
      const saved = localStorage.getItem('iim_admin_session');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const handleLogin = (user) => {
    try {
      localStorage.setItem('iim_admin_session', JSON.stringify(user));
    } catch (_) {}
    setAdminUser(user);
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem('iim_admin_session');
    } catch (_) {}
    setAdminUser(null);
  };

  if (!adminUser) {
    return (
      <AdminLogin
        onLogin={handleLogin}
        onLoginSuccess={handleLogin}
      />
    );
  }

  return (
    <AdminDashboard
      admin={adminUser}
      onLogout={handleLogout}
    />
  );
}