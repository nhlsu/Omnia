
import {
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";

import {
  Routes,
  Route,
  Navigate,
  Outlet,
  useNavigate,
  useLocation,
} from "react-router-dom";

import {
  getCurrentUser,
  refreshCurrentUser,
  subscribeAuth,
} from "./AppContext.jsx";

import Login from "./pages/Account/Login.jsx";
import SignUp from "./pages/Account/SignUp.jsx";
import ForgotPassword from "./pages/Account/ForgotPassword.jsx";
import ResetPassword from "./pages/Account/ResetPassword.jsx";

import Placeholder from "./pages/Placeholder.jsx";

import HomePage from "./pages/owner/HomePage.jsx";
import CreateWishlistPage from "./pages/owner/CreateWishlistPage.jsx";
import WishlistSettingsPage from "./pages/owner/WishlistSettingsPage.jsx";
import ShareWishlistPage from "./pages/owner/ShareWishlistPage.jsx";
import ProfilePage from "./pages/owner/ProfilePage.jsx";
import AddGiftPage from "./pages/owner/AddGiftPage.jsx";
import WishlistPage from "./pages/owner/WishlistPage.jsx";
import EditGiftPage from "./pages/owner/EditGiftPage.jsx";

import AdminPage from "./pages/admin/AdminPage";

import GuestWishlistPage from "./pages/guest/GuestWishlistPage.jsx";
import GiftDetailsPage from "./pages/guest/GiftDetailsPage.jsx";
import ReservationConfirmedPage from "./pages/guest/ReservationConfirmedPage.jsx";
import ManageReservationPage from "./pages/guest/ManageReservationPage.jsx";
import GroupGiftPage from "./pages/guest/GroupGiftPage.jsx";
import GroupGiftNotesPage from "./pages/guest/GroupGiftNotesPage.jsx";

// ==============================
// Protected routes
// ==============================

function ProtectedRoute({
  user,
  requiredRole,
  sessionStatus,
  onRetry,
}) {
  // Wait until authentication has been restored
  if (sessionStatus === "loading") {
    return (
      <main role="status" style={{ padding: "2rem" }}>
        <p>Restoring your session...</p>
      </main>
    );
  }

  // Handle backend connection failures
  if (sessionStatus === "error") {
    return (
      <main style={{ padding: "2rem" }}>
        <p role="alert">
          Unable to verify your session.
          Please try again.
        </p>

        <button type="button" onClick={onRetry}>
          Retry
        </button>
      </main>
    );
  }

  // Require authentication
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  // Require the correct role
  if (user.role !== requiredRole) {
    return (
      <Navigate
        to={
          user.role === "admin"
            ? "/admin"
            : "/"
        }
        replace
      />
    );
  }

  // Render the protected child route
  return <Outlet />;
}

// ==============================
// Application
// ==============================

function App() {
  const navigate = useNavigate();
  const location = useLocation();

  // Subscribe to changes in the authentication service
  const user = useSyncExternalStore(
    subscribeAuth,
    getCurrentUser
  );

  const [sessionStatus, setSessionStatus] =
    useState("loading");

  const [restoreAttempt, setRestoreAttempt] =
    useState(0);

  // Restore authentication when the application loads
  useEffect(() => {
    let active = true;

    async function restoreSession() {
      setSessionStatus("loading");

      try {
        await refreshCurrentUser();

        if (active) {
          setSessionStatus("ready");
        }

      } catch {
        if (active) {
          setSessionStatus("error");
        }
      }
    }

    restoreSession();

    // Ignore outdated component updates
    return () => {
      active = false;
    };
  }, [restoreAttempt]);

  // Retry session restoration
  function retrySession() {
    setSessionStatus("loading");

    setRestoreAttempt(
      previous => previous + 1
    );
  }

  // Navigate after successful login or registration
  function handleAuthSuccess(authenticatedUser) {
    setSessionStatus("ready");

    if (authenticatedUser.role === "admin") {
      navigate("/admin", { replace: true });

    } else {
      navigate("/", { replace: true });
    }
  }

  return (
    <Routes>

      {/* ============================== */}
      {/* 1 · Account — Public routes */}
      {/* ============================== */}

      <Route
        path="/signup"
        element={
          <SignUp
            onRegistered={handleAuthSuccess}
            onLogin={() => navigate("/login")}
          />
        }
      />

      <Route
        path="/login"
        element={
          <Login
            onLoggedIn={handleAuthSuccess}
            onForgotPassword={
              () => navigate("/forgot-password")
            }
            onCreateAccount={
              () => navigate("/signup")
            }
          />
        }
      />

      <Route
        path="/forgot-password"
        element={
          <ForgotPassword
            onBack={() => navigate("/login")}
          />
        }
      />

      <Route
        path="/reset-password"
        element={
          <ResetPassword
            key={location.key}
            onBack={
              () => navigate("/forgot-password", {
                replace: true
              })
            }
            onLogin={
              () => navigate("/login", {
                replace: true
              })
            }
            onRequestNewLink={
              () => navigate("/forgot-password", {
                replace: true
              })
            }
          />
        }
      />

      {/* ============================== */}
      {/* 2 · Registry Owner — Protected */}
      {/* ============================== */}

      <Route
        element={
          <ProtectedRoute
            user={user}
            requiredRole="owner"
            sessionStatus={sessionStatus}
            onRetry={retrySession}
          />
        }
      >
        <Route
          path="/"
          element={<HomePage />}
        />

        <Route
          path="/my-wishlists/new"
          element={<CreateWishlistPage />}
        />

        <Route
          path="/my-wishlists/:registryId"
          element={<WishlistPage />}
        />

        <Route
          path="/my-wishlists/:registryId/gifts/new"
          element={<AddGiftPage />}
        />

        <Route
          path="/my-wishlists/:registryId/gifts/:giftId/edit"
          element={<EditGiftPage />}
        />

        <Route
          path="/my-wishlists/:registryId/settings"
          element={<WishlistSettingsPage />}
        />

        <Route
          path="/my-wishlists/:registryId/share"
          element={<ShareWishlistPage />}
        />

        <Route
          path="/profile"
          element={<ProfilePage />}
        />
      </Route>

      {/* ============================== */}
      {/* 3 · Guest — No login required */}
      {/* ============================== */}

      <Route
        path="/wishlist/:registryId"
        element={<GuestWishlistPage />}
      />

      <Route
        path="/wishlist/:registryId/gift/:giftId"
        element={<GiftDetailsPage />}
      />

      <Route
        path="/wishlist/:registryId/reserved"
        element={<ReservationConfirmedPage />}
      />

      <Route
        path="/wishlist/:registryId/manage"
        element={<ManageReservationPage />}
      />

      <Route
        path="/wishlist/:registryId/gift/:giftId/group"
        element={<GroupGiftPage />}
      />

      <Route
        path="/wishlist/:registryId/gift/:giftId/notes"
        element={<GroupGiftNotesPage />}
      />

      {/* ============================== */}
      {/* 4 · Admin — Protected */}
      {/* ============================== */}

      <Route
        element={
          <ProtectedRoute
            user={user}
            requiredRole="admin"
            sessionStatus={sessionStatus}
            onRetry={retrySession}
          />
        }
      >
        <Route
          path="/admin"
          element={<AdminPage />}
        />
      </Route>

      {/* Unknown routes */}
      <Route
        path="*"
        element={
          <Placeholder title="Page not found" />
        }
      />

    </Routes>
  );
}

export default App;
