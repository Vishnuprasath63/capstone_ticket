// src/App.tsx
//
// Application entry point.
// Handles the auth gate: shows Login/MFA for unauthenticated users,
// then hands the CurrentUser to the common_ui AppShell shell.

import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Spinner from "react-bootstrap/Spinner";

import { AuthProvider, useAuth } from "./context/AuthContext";
import AppRoutes from "./routes/AppRoutes";

import LoginPage from "./pages/LoginPage";
import MFAVerificationPage from "./pages/MFAVerificationPage";

// Inner component so it can consume the AuthContext
const AppInner: React.FC = () => {
  const { currentUser, isAuthenticated, isValidating, mfaPending, logout } = useAuth();

  // Wait for the startup token-validation check before rendering anything.
  // This prevents pages from firing API calls before we know if the user is logged in.
  if (isValidating) {
    return (
      <div
        className="d-flex align-items-center justify-content-center"
        style={{ minHeight: "100vh", flexDirection: "column", gap: 16 }}
      >
        <Spinner animation="border" style={{ color: "#4f46e5", width: 48, height: 48 }} />
        <span style={{ color: "#6b7280", fontSize: "0.9rem" }}>Verifying session…</span>
      </div>
    );
  }

  // If not authenticated, serve the standalone Login / MFA pages
  if (!isAuthenticated) {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/mfa" element={mfaPending ? <MFAVerificationPage /> : <Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    );
  }

  // Authenticated — hand control to the common_ui AppRoutes shell
  // currentUser is guaranteed non-null here
  return (
    <AppRoutes
      currentUser={currentUser!}
      // TODO (Team 7): replace with real unread count from your notification API
      notificationCount={4}
      onSearch={(q) => console.log("Search:", q)}
      onLogout={logout}
      onProfileClick={() => window.location.assign("/users/profile")}
      onSettingsClick={() => window.location.assign("/users/profile")}
    />
  );
};

const App: React.FC = () => (
  <AuthProvider>
    <AppInner />
  </AuthProvider>
);

export default App;
