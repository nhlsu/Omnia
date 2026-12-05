import { Navigate, useNavigate } from "react-router-dom";
import { getCurrentUser, logoutUser } from "../../AppContext";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle, ArrowLeft, ArrowRight, Bell, Check, ChevronRight,
  CircleCheck, ClipboardList, Gift, LayoutDashboard, MoreHorizontal,
  PartyPopper, Plus, Search, Settings, ShieldAlert, Store, Users, UsersRound,
  X,
} from "lucide-react";
import "./AdminPage.css";

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "users", label: "Users", icon: UsersRound },
  { id: "reports", label: "Reports", icon: FlagIcon },
  { id: "settings", label: "Settings", icon: Settings },
];

function FlagIcon(props) { return <ShieldAlert {...props} />; }
function Icon({ icon: IconComponent }) { return <span className="om-icon" aria-hidden="true"><IconComponent size={18} strokeWidth={1.9} /></span>; }
function formatDate(value) { if (!value || Number.isNaN(Date.parse(value))) return "—"; return new Date(value).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }); }

async function fetchAdminUsers(search, page, signal) {
  const query = new URLSearchParams({
    search: search.trim(),
    page: String(page),
    limit: "20",
  });

  const response = await fetch(`/api/admin/users?${query}`, {
    credentials: "same-origin",
    signal,
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Could not load users.");
  }

  return result.data;
}

async function fetchAdminUserDetails(userId, signal) {
  const response = await fetch(
    `/api/admin/users/${encodeURIComponent(userId)}`,
    { credentials: "same-origin", signal }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Could not load user details.");
  }

  return result.data;
}

async function fetchAdminReports(filter, signal) {
  const query = new URLSearchParams({ filter });

  const response = await fetch(`/api/admin/reports?${query}`, {
    credentials: "same-origin",
    signal,
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Could not load reports.");
  }

  return result.data;
}

async function fetchAdminReportDetails(reportId, signal) {
  const response = await fetch(
    `/api/admin/reports/${encodeURIComponent(reportId)}`,
    { credentials: "same-origin", signal }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Could not load report details.");
  }

  return result.data;
}

async function fetchAdminStores(signal) {
  const response = await fetch("/api/admin/stores", {
    credentials: "same-origin",
    signal,
  });

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result?.message || "Could not load stores.");
  }

  const result = await response.json();
  return result.data;
}

async function fetchAdminOccasionTypes(signal) {
  const response = await fetch("/api/admin/occasion-types", {
    credentials: "same-origin",
    signal,
  });

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result?.message || "Could not load occasion types.");
  }

  const result = await response.json();
  return result.data;
}

async function fetchAdminDashboard(signal) {
  const response = await fetch("/api/admin/dashboard", {
    credentials: "same-origin",
    signal,
  });

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result?.message || "Could not load dashboard.");
  }

  const result = await response.json();
  return result.data;
}


export default function AdminPage() {

  const navigate = useNavigate();
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  async function handleLogout() {
    try {
      await logoutUser();
    } finally {
      navigate("/login", { replace: true });
    }
  }


  const [page, setPage] = useState("dashboard");
  const [dashboardResult, setDashboardResult] = useState({
  data: null,
  loading: true,
  error: "",
});
  const [userQuery, setUserQuery] = useState("");
  const [usersPage, setUsersPage] = useState(1);
  const [usersResult, setUsersResult] = useState({
    rows: [],
    loading: false,
    error: "",
  });
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [userDetailsResult, setUserDetailsResult] = useState({
  id: null,
  user: null,
  error: "",
});
  const [reportFilter, setReportFilter] = useState("Open");
  const [reportsResult, setReportsResult] = useState({
  rows: [],
  loading: false,
  error: "",
  });
  const [selectedReportId, setSelectedReportId] = useState(null);
  const [reportDetailsResult, setReportDetailsResult] = useState({
  id: null,
  report: null,
  error: "",
  });
  const [settingsTab, setSettingsTab] = useState("stores");
  const [storesRevision, setStoresRevision] = useState(0);
  const [occasionsRevision, setOccasionsRevision] = useState(0);
  const [occasionsResult, setOccasionsResult] = useState({
  rows: [],
  loading: false,
  error: "",
});
  const [storesResult, setStoresResult] = useState({
  rows: [],
  loading: false,
  error: "",
});
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState("");

  const toastTimer = useRef(null);
  useEffect(() => {
  if (page !== "users") return;

  const controller = new AbortController();

  async function loadUsers() {
    try {
      const rows = await fetchAdminUsers(userQuery, usersPage, controller.signal);

      if (!controller.signal.aborted) {
        setUsersResult({ rows, loading: false, error: "" });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setUsersResult({ rows: [], loading: false, error: error.message });
      }
    }
  }

  queueMicrotask(() => {
    if (controller.signal.aborted) return;
    setUsersResult({ rows: [], loading: true, error: "" });
    loadUsers();
  });
  return () => controller.abort();
}, [page, userQuery, usersPage]);

useEffect(() => {
  if (page !== "users" || selectedUserId === null) return;

  const controller = new AbortController();

  async function loadUserDetails() {
    try {
      const user = await fetchAdminUserDetails(selectedUserId, controller.signal);
      if (controller.signal.aborted) return;

      setUserDetailsResult({
        id: selectedUserId,
        user: {
          ...user,
          role: user.role === "admin" ? "Admin" : "Registry Owner",
          status: user.status === "suspended" ? "Suspended" : "Active",
        },
        error: "",
      });
    } catch (error) {
      if (controller.signal.aborted) return;

      setUserDetailsResult({
        id: selectedUserId,
        user: null,
        error: error.message,
      });
    }
  }

  queueMicrotask(() => {
    if (controller.signal.aborted) return;
    setUserDetailsResult({ id: selectedUserId, user: null, error: "" });
    loadUserDetails();
  });
  return () => controller.abort();
}, [page, selectedUserId]);

useEffect(() => {
  if (page !== "reports") return;

  const controller = new AbortController();

  async function loadReports() {
    try {
      const rows = await fetchAdminReports(reportFilter, controller.signal);

      if (!controller.signal.aborted) {
        setReportsResult({ rows, loading: false, error: "" });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setReportsResult({ rows: [], loading: false, error: error.message });
      }
    }
  }

  queueMicrotask(() => {
    if (controller.signal.aborted) return;
    setReportsResult({ rows: [], loading: true, error: "" });
    loadReports();
  });
  return () => controller.abort();
}, [page, reportFilter]);


useEffect(() => {
  if (page !== "reports" || selectedReportId === null) return;

  const controller = new AbortController();

  async function loadReportDetails() {
    try {
      const report = await fetchAdminReportDetails(
        selectedReportId,
        controller.signal
      );

      if (!controller.signal.aborted) {
        setReportDetailsResult({ id: selectedReportId, report, error: "" });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setReportDetailsResult({
          id: selectedReportId,
          report: null,
          error: error.message,
        });
      }
    }
  }

  queueMicrotask(() => {
    if (controller.signal.aborted) return;
    setReportDetailsResult({ id: selectedReportId, report: null, error: "" });
    loadReportDetails();
  });

  return () => controller.abort();
}, [page, selectedReportId]);



useEffect(() => {
  if (page !== "settings" || settingsTab !== "stores") return;

  const controller = new AbortController();

  async function loadStores() {
    try {
      const rows = await fetchAdminStores(controller.signal);

      if (!controller.signal.aborted) {
        setStoresResult({ rows, loading: false, error: "" });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setStoresResult({ rows: [], loading: false, error: error.message });
      }
    }
 }

  queueMicrotask(() => {
    if (controller.signal.aborted) return;
    setStoresResult({ rows: [], loading: true, error: "" });
    loadStores();
  });
  return () => controller.abort();
}, [page, settingsTab, storesRevision]);
useEffect(() => {
  if (page !== "settings" || settingsTab !== "occasions") return;

  const controller = new AbortController();

  async function loadOccasions() {
    try {
      const rows = await fetchAdminOccasionTypes(controller.signal);

      if (!controller.signal.aborted) {
        setOccasionsResult({ rows, loading: false, error: "" });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setOccasionsResult({ rows: [], loading: false, error: error.message });
      }
    }
  }

  queueMicrotask(() => {
    if (controller.signal.aborted) return;
    setOccasionsResult({ rows: [], loading: true, error: "" });
    loadOccasions();
  });
 return () => controller.abort();
}, [page, settingsTab, occasionsRevision]);
useEffect(() => {
  if (page !== "dashboard") return;

  const controller = new AbortController();

  async function loadDashboard() {
    try {
      const data = await fetchAdminDashboard(controller.signal);

      if (!controller.signal.aborted) {
        setDashboardResult({ data, loading: false, error: "" });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setDashboardResult({ data: null, loading: false, error: error.message });
      }
    }
  }

  queueMicrotask(() => {
    if (controller.signal.aborted) return;
    setDashboardResult({ data: null, loading: true, error: "" });
    loadDashboard();
  });
  return () => controller.abort();
}, [page]);


  useEffect(() => {
    return () => window.clearTimeout(toastTimer.current);
  }, []);

  const notify = (message) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2800);
  };
  const counts = dashboardResult.data?.counts;
const openReports = counts?.openReports;

const stats = [
  {
    label: "Users",
    value: counts?.users.toLocaleString() ?? "—",
    icon: Users,
    tone: "lavender",
  },
  {
    label: "Wishlists",
    value: counts?.wishlists.toLocaleString() ?? "—",
    icon: ClipboardList,
    tone: "mint",
  },
  {
    label: "Gift items",
    value: counts?.giftItems.toLocaleString() ?? "—",
    icon: Gift,
    tone: "peach",
  },
  {
    label: "Open reports",
    value: openReports?.toLocaleString() ?? "—",
    icon: ShieldAlert,
    tone: "purple",
    action: () => {
      setReportFilter("Open");
      setSelectedReportId(null);
      setPage("reports");
    },
  },
];
  const listUsers = usersResult.rows.map((user) => ({
  ...user,
  status: user.status === "suspended" ? "Suspended" : "Active",
}));

function changeUserQuery(value) {
  setUserQuery(value);
  setUsersPage(1);
}


  // Only administrators may open the admin pages. Typing /admin is not enough:
  // logged out → login page; logged in but not an admin → owner Home.
  // (This check comes after all the hooks above, because React hooks must always run.)
  const currentUser = getCurrentUser();
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (currentUser.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  const selectedDetails =
  userDetailsResult.id === selectedUserId ? userDetailsResult : null;
  const selectedUser = selectedDetails?.user;
  const selectedReportDetails =
  reportDetailsResult.id === selectedReportId ? reportDetailsResult : null;

const selectedReport = selectedReportDetails?.report;

  function navTo(id) {
    setPage(id);
    if (id !== "users") setSelectedUserId(null);
    if (id !== "reports") setSelectedReportId(null);
  }

  async function requestUserStatusChange(userId, status, reason = "") {
  const response = await fetch(
    `/api/admin/users/${encodeURIComponent(userId)}/status`,
    {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Omnia-CSRF": "1" },
      body: JSON.stringify({ status, reason }),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Could not update account status.");
  }

  return result.data;
}

 async function changeUserStatus(userId, status, reason = "") {
  const updated = await requestUserStatusChange(userId, status, reason);
  const suspended = updated.status === "suspended";

  setUsersResult((current) => ({
    ...current,
    rows: current.rows.map((user) =>
      user.id === updated.id
        ? { ...user, status: updated.status }
        : user
    ),
  }));

  setUserDetailsResult((current) => {
    if (current.id !== updated.id || !current.user) return current;

    return {
      ...current,
      user: {
        ...current.user,
        status: suspended ? "Suspended" : "Active",
        suspensionReason: updated.suspensionReason,
      },
    };
  });

  notify(suspended ? "Account suspended." : "Account reactivated.");
  setModal(null);
}

function suspendUser(userId, reason) {
  return changeUserStatus(userId, "suspended", reason);
}

function reactivateUser(userId) {
  return changeUserStatus(userId, "active");
}
 async function decideReport(report, decision, action, reason) {
  const response = await fetch(
    `/api/admin/reports/${encodeURIComponent(report.id)}/decision`,
    {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Omnia-CSRF": "1" },
      body: JSON.stringify({ decision, action, reason }),
    }
  );

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result?.message || "Could not save the report decision.");
  }

  setReportsResult((current) => ({
    ...current,
    rows: current.rows.filter((item) => item.id !== report.id),
  }));
  setReportDetailsResult({ id: null, report: null, error: "" });
  setModal(null);
  setSelectedReportId(null);
  notify(decision === "resolved" ? "Report resolved." : "Report dismissed.");
}

  async function restoreRegistry(registryId) {
  try {
    const response = await fetch(
      `/api/admin/registries/${encodeURIComponent(registryId)}/restore`,
      { method: "PATCH", credentials: "same-origin", headers: { "X-Omnia-CSRF": "1" } }
    );

    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result?.message || "Could not restore wishlist.");
    }

    setReportDetailsResult((current) => {
      if (current.report?.registryId !== registryId) return current;

      return {
        ...current,
        report: { ...current.report, isHidden: false },
      };
    });

    notify("Wishlist restored.");
  } catch (error) {
    notify(error.message || "Could not restore wishlist.");
  }
}

  async function submitStore(formData) {
  const isAdding = modal.mode === "add";
  const path = isAdding
    ? "/api/admin/stores"
    : `/api/admin/stores/${encodeURIComponent(modal.record.id)}`;

  const response = await fetch(path, {
    method: isAdding ? "POST" : "PATCH",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-Omnia-CSRF": "1" },
    body: JSON.stringify(formData),
  });

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result?.message || "Could not save the store.");
  }

  setStoresRevision((current) => current + 1);
  setModal(null);
  notify(isAdding ? "Store added." : "Store updated.");
}

  async function submitOccasion(formData) {
  const isAdding = modal.mode === "add";
  const path = isAdding
    ? "/api/admin/occasion-types"
    : `/api/admin/occasion-types/${encodeURIComponent(modal.record.id)}`;

  const response = await fetch(path, {
    method: isAdding ? "POST" : "PATCH",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-Omnia-CSRF": "1" },
    body: JSON.stringify(formData),
  });

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result?.message || "Could not save the occasion type.");
  }

  setOccasionsRevision((current) => current + 1);
  setModal(null);
  notify(isAdding ? "Occasion type added." : "Occasion type updated.");
}

  async function toggleStore(store) {
  const isActive = !store.isActive;

  try {
    const response = await fetch(
      `/api/admin/stores/${encodeURIComponent(store.id)}`,
      {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Omnia-CSRF": "1" },
        body: JSON.stringify({ isActive }),
      }
    );

    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result?.message || "Could not update the store status.");
    }

    setStoresRevision((current) => current + 1);
    notify(isActive ? "Store activated." : "Store deactivated.");
  } catch (error) {
    notify(error.message || "Could not update the store status.");
  }
}

  async function toggleOccasion(occasion) {
  const isActive = !occasion.isActive;

  try {
    const response = await fetch(
      `/api/admin/occasion-types/${encodeURIComponent(occasion.id)}`,
      {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Omnia-CSRF": "1" },
        body: JSON.stringify({ isActive }),
      }
    );

    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result?.message || "Could not update the occasion status.");
    }

    setOccasionsRevision((current) => current + 1);
    notify(isActive ? "Occasion type activated." : "Occasion type deactivated.");
  } catch (error) {
    notify(error.message || "Could not update the occasion status.");
  }
}

  return (
    <div className="om-app">
      <aside className="om-sidebar">
        <Brand />
        <div className="om-side-label">ADMIN MENU</div>
        <nav className="om-side-nav" aria-label="Admin navigation">
          {navItems.map((item) => <button key={item.id} className={`om-nav-item ${page === item.id ? "active" : ""}`} onClick={() => navTo(item.id)}><Icon icon={item.icon} /><span>{item.label}</span>{item.id === "reports" && openReports > 0 && <b className="om-nav-count">{openReports}</b>}</button>)}
        </nav>
        <div className="om-sidebar-foot">
  <span className="om-avatar small">A</span>

  <span>
    <b>Omnia Admin</b>
    <small>Administrator</small>
  </span>

  <div className="om-account-menu">
    <button
      type="button"
      className="om-more"
      aria-label="Account menu"
      aria-expanded={showAccountMenu}
      onClick={() => setShowAccountMenu(!showAccountMenu)}
    >
      <MoreHorizontal size={18} />
    </button>

    {showAccountMenu && (
      <button
        type="button"
        className="om-logout-button"
        onClick={handleLogout}
      >
        Log out
      </button>
    )}
  </div>
</div>
     
      </aside>

      <main className="om-main">
        <header className="om-topbar">
          <div className="om-mobile-brand"><Brand /></div>
          <div className="om-breadcrumb">
            <button  type="button" className="om-text-button" onClick={() => navTo("dashboard")}>Admin</button>
            <span>/</span> <b>{page === "settings" ? "Settings" : selectedUser ? "User details" : selectedReport ? "Report details" : page[0].toUpperCase() + page.slice(1)}</b></div>
          <div className="om-top-actions"><button className="om-icon-button" aria-label="Notifications" onClick={() => { setReportFilter("Open"); setSelectedReportId(null); setPage("reports"); }}><Bell size={17} strokeWidth={1.8} />{openReports > 0 && <i />}</button><details style={{ position: "relative" }}>
  <summary
    className="om-avatar"
    aria-label="Account menu"
    style={{ cursor: "pointer", listStyle: "none" }}
  >
    A
  </summary>

  <button
    type="button"
    className="om-button secondary"
    onClick={handleLogout}
    style={{
      position: "absolute",
      top: "calc(100% + 8px)",
      right: 0,
      zIndex: 10,
      whiteSpace: "nowrap",
      backgroundColor: "white",
    }}
  >
    Log out
  </button>
</details><div className="om-admin-label"><b>Omnia Admin</b><small>Admin account</small></div></div>
        </header>

        <div className="om-content">
          {page === "dashboard" && <Dashboard result={dashboardResult} stats={stats} onNav={navTo} onSettingsTab={setSettingsTab} />}
          {page === "users" && selectedUserId === null && (
  <UsersPage
    users={listUsers}
    query={userQuery}
    onQuery={changeUserQuery}
    onSelect={setSelectedUserId}
    loading={usersResult.loading}
    error={usersResult.error}
  />
)}

{page === "users" &&
  selectedUserId === null &&
  !usersResult.loading &&
  !usersResult.error &&
  (usersPage > 1 || listUsers.length === 20) && (
    <nav className="om-list-toolbar" aria-label="User list pages">
      <button
        type="button"
        className="om-button secondary"
        disabled={usersPage === 1}
        onClick={() => setUsersPage((current) => current - 1)}
      >
        Previous
      </button>

      <span>Page {usersPage}</span>

      <button
        type="button"
        className="om-button secondary"
        disabled={listUsers.length < 20}
        onClick={() => setUsersPage((current) => current + 1)}
      >
        Next
      </button>
    </nav>
  )}

{page === "users" && selectedUserId !== null && (
  selectedUser ? (
    <UserDetails
      user={selectedUser}
      onBack={() => setSelectedUserId(null)}
      onSuspend={() => setModal({ type: "suspend", user: selectedUser })}
      onReactivate={() => setModal({ type: "reactivate", user: selectedUser })}
    />
  ) : (
    <section className="om-panel">
      <button
        type="button"
        className="om-back-button"
        onClick={() => setSelectedUserId(null)}
      >
        <ArrowLeft size={14} /> Users
      </button>

      {selectedDetails?.error ? (
        <p className="om-form-error" role="alert">{selectedDetails.error}</p>
      ) : (
        <p role="status">Loading user details…</p>
      )}
    </section>
  )
)}
{page === "reports" && selectedReportId === null && (
  <ReportsPage
    reports={reportsResult.rows}
    loading={reportsResult.loading}
    error={reportsResult.error}
    filter={reportFilter}
    onFilter={setReportFilter}
    onSelect={setSelectedReportId}
  />
)}

{page === "reports" && selectedReportId !== null && (
  selectedReport ? (
    <ReportDetails
      report={selectedReport}
      onBack={() => setSelectedReportId(null)}
      onResolve={(action) =>
        setModal({ type: "report-action", report: selectedReport, action })
      }
      onDismiss={() => setModal({ type: "dismiss", report: selectedReport })}
      onRestore={restoreRegistry}
    />
  ) : (
    <section className="om-panel">
      <button
        type="button"
        className="om-back-button"
        onClick={() => setSelectedReportId(null)}
      >
        <ArrowLeft size={14} /> Reports
      </button>

      {selectedReportDetails?.error ? (
        <p className="om-form-error" role="alert">{selectedReportDetails.error}</p>
      ) : (
        <p role="status">Loading report details…</p>
      )}
    </section>
  )
)}
          {page === "settings" && <SettingsPage storesResult={storesResult} occasionsResult={occasionsResult} tab={settingsTab} onTab={setSettingsTab} onAdd={(type) => setModal({ type, mode: "add" })} onEdit={(type, record) => setModal({ type, mode: "edit", record })} onToggleStore={toggleStore} onToggleOccasion={toggleOccasion} />}
        </div>
      </main>

      <nav className="om-mobile-nav" aria-label="Admin navigation">
        {navItems.map((item) => <button key={item.id} className={page === item.id ? "active" : ""} onClick={() => navTo(item.id)}><Icon icon={item.icon} /><small>{item.label}</small>{item.id === "reports" && openReports > 0 && <i />}</button>)}
      </nav>

      {modal && <AdminModal modal={modal} onClose={() => setModal(null)} onSuspend={suspendUser} onReactivate={reactivateUser} onReportDecision={decideReport} onStore={submitStore} onOccasion={submitOccasion} />}
      {toast && <div className="om-toast" role="status"><span><Check size={12} strokeWidth={2.6} /></span>{toast}</div>}
    </div>
  );
}

function Brand() {
  return <div className="om-brand"><span className="om-brand-mark">o</span><span>omnia</span><em>Admin</em></div>;
}

function PageHeading({ eyebrow, title, description, actions }) {
  return <div className="om-page-heading"><div>{eyebrow && <div className="om-eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="om-heading-actions">{actions}</div>}</div>;
}

function Dashboard({ result, stats, onNav, onSettingsTab }) {
  if (result.loading) {
    return <p role="status">Loading dashboard…</p>;
  }

  if (result.error) {
    return <p className="om-form-error" role="alert">{result.error}</p>;
  }

  const { counts, recentReports: recent } = result.data;
  return <>
    <PageHeading eyebrow="PLATFORM OVERVIEW" title="Dashboard" description="A quick overview of what’s happening on Omnia." actions={<span className="om-updated"><span /> Updated just now</span>} />
    <section className="om-stat-grid" aria-label="Platform statistics">
      {stats.map((stat) => { const StatIcon = stat.icon; return <button key={stat.label} className={`om-stat-card ${stat.tone}`} onClick={stat.action || undefined}><span className="om-stat-top"><span>{stat.label}</span><span className="om-stat-icon"><StatIcon size={17} strokeWidth={1.8} /></span></span><strong>{stat.value}</strong><span className="om-stat-foot">Total on platform <ArrowRight size={13} /></span></button>; })}
    </section>
    <section className="om-panel om-recent-panel">
      <div className="om-panel-heading"><div><h2>Reports to review</h2><p>Recent reports that need your attention.</p></div><button className="om-text-button" onClick={() => onNav("reports")}>View all <ArrowRight size={13} /></button></div>
      {recent.length ? <div className="om-report-preview-list">{recent.map((report) => <button className="om-report-preview" key={report.id} onClick={() => onNav("reports")}><span className="om-report-symbol"><FlagIcon size={16} /></span><span className="om-report-preview-copy"><b>{report.reportedContent}</b><small>{report.type} · {report.reason}</small></span><span className="om-status open">Open</span><ChevronRight className="om-chevron" size={18} /></button>)}</div> : <EmptyState icon={<CircleCheck size={20} />} title="All clear" text="There are no open reports to review." />}
    </section>
    <section className="om-panel om-manage-panel"><div className="om-panel-heading"><div><h2>Manage platform</h2><p>Keep supported options up to date.</p></div></div><div className="om-manage-grid">
      <button className="om-manage-card" onClick={() => { onSettingsTab("stores"); onNav("settings"); }}><span className="om-manage-icon"><Store size={17} /></span><span><b>Supported stores</b><small>{counts.activeStores} active stores</small></span><ChevronRight className="om-chevron" size={18} /></button>
      <button className="om-manage-card" onClick={() => { onSettingsTab("occasions"); onNav("settings"); }}><span className="om-manage-icon"><PartyPopper size={17} /></span><span><b>Occasion types</b><small>{counts.activeOccasionTypes} active types</small></span><ChevronRight className="om-chevron" size={18} /></button>
    </div></section>
    <footer className="om-footer">Omnia Admin <span>·</span> Keeping celebrations thoughtful</footer>
  </>;
}

function UsersPage({ users, query, onQuery, onSelect, loading, error }) {
  return (
    <>
      <PageHeading
        eyebrow="ACCOUNT MANAGEMENT"
        title="Users"
        description="Search and manage registry owner accounts."
      />

      <section className="om-panel">
        <div className="om-list-toolbar">
          <label className="om-search">
            <Search size={17} />
            <input
              value={query}
              onChange={(event) => onQuery(event.target.value)}
              placeholder="Search by name or email"
              aria-label="Search users by name or email"
            />
          </label>

          {!loading && !error && (
            <span className="om-result-count">
              {users.length} {users.length === 1 ? "result" : "results"} on this page
            </span>
          )}
        </div>

        {loading && <p role="status">Loading users…</p>}

        {error && <p className="om-form-error" role="alert">{error}</p>}

        {!loading && !error && users.length === 0 && (
          <EmptyState
            icon={<Search size={19} />}
            title={query.trim() ? "No users match your search." : "No users found."}
            text={query.trim() ? "Try a different name or email address." : ""}
          />
        )}

        {!loading && !error && users.length > 0 && (
          <div className="om-user-list">
            {users.map((user) => (
              <button
                type="button"
                className="om-user-row"
                key={user.id}
                onClick={() => onSelect(user.id)}
              >
                <span className="om-avatar user-avatar">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="om-user-main">
                  <b>{user.name}</b>
                  <small>{user.email}</small>
                </span>
                <span className="om-user-meta">
                  <b>{user.registries}</b>
                  <small>Wishlists</small>
                </span>
                <span className={`om-status ${user.status === "Active" ? "active" : "suspended"}`}>
                  {user.status}
                </span>
                <ChevronRight className="om-chevron" size={18} />
              </button>
            ))}
          </div>
        )}
      </section>

      <p className="om-page-note">
        Account details include join date, registry count, gift count and account status.
      </p>
    </>
  );
}

function UserDetails({ user, onBack, onSuspend, onReactivate }) {
  return <>
    <button className="om-back-button" onClick={onBack}><ArrowLeft size={14} /> <span>Users</span></button>
    <PageHeading eyebrow="ACCOUNT DETAILS" title="User details" description="Review the account and its activity." />
    <section className="om-user-detail-card om-panel">
      <div className="om-user-profile"><span className="om-avatar profile-avatar">{user.name.slice(0, 1).toUpperCase()}</span><div><h2>{user.name}</h2><p>{user.email}</p></div><span className={`om-status ${user.status === "Active" ? "active" : "suspended"}`}>{user.status}</span></div>
      <div className="om-details-grid"><Detail label="Joined" value={formatDate(user.joinedAt)} /><Detail label="Wishlists" value={user.registries} /><Detail label="Gift items" value={user.gifts} /><Detail label="Role" value={user.role} /></div>
      {user.status === "Suspended" && user.suspensionReason && <div className="om-info-banner"><span>ⓘ</span><div><b>Account suspended</b><small>Reason: {user.suspensionReason}</small></div></div>}
      {user.role === "Admin" ? <div className="om-info-banner"><span>ⓘ</span><div><b>Administrator account</b><small>Admin accounts cannot be suspended from this screen.</small></div></div> : user.status === "Active" ? <button className="om-button danger full" onClick={onSuspend}>Suspend account</button> : <button className="om-button secondary full" onClick={onReactivate}>Reactivate account</button>}
      <p className="om-helper">Suspended accounts cannot sign in. Guest access checks block their wishlists.</p>
    </section>
  </>;
}

function Detail({ label, value }) { return <div className="om-detail"><span>{label}</span><b>{value}</b></div>; }

function ReportsPage({ reports, filter, onFilter, onSelect, loading, error }) {
  return <>
    <PageHeading eyebrow="SAFETY & MODERATION" title="Reports" description="Review content reported by guests." />
    <section className="om-panel">
      <div className="om-tabs"><button className={filter === "Open" ? "active" : ""} onClick={() => onFilter("Open")}>Open <span>{reports.length && filter === "Open" ? reports.length : ""}</span></button><button className={filter === "Closed" ? "active" : ""} onClick={() => onFilter("Closed")}>Closed</button></div>
      {loading ? (
  <p role="status">Loading reports…</p>
) : error ? (
  <p className="om-form-error" role="alert">{error}</p>
) : reports.length ?<div className="om-report-list">{reports.map((report) => <button className="om-report-row" key={report.id} onClick={() => onSelect(report.id)}><span className="om-report-symbol"><FlagIcon size={16} /></span><span className="om-report-preview-copy"><b>{report.reportedContent}</b><small>{report.type} · {report.reason}</small><small>Reported {formatDate(report.createdAt)}</small></span><span className={`om-status ${report.status === "Open" ? "open" : "closed"}`}>{report.status}</span><ChevronRight className="om-chevron" size={18} /></button>)}</div> : <EmptyState icon={filter === "Open" ? <CircleCheck size={19} /> : <ClipboardList size={19} />} title={filter === "Open" ? "No open reports" : "No closed reports yet"} text={filter === "Open" ? "New reports will appear here." : "Reviewed reports will appear here."} />}
    </section>
  </>;
}

function ReportDetails({ report, onBack, onResolve, onDismiss, onRestore }) {
  const isWishlist = report.type === "Wishlist";
  const isOpen = report.status === "Open";

  return (
    <>
      <button className="om-back-button" onClick={onBack}>
        <ArrowLeft size={14} /> <span>Reports</span>
      </button>

      <PageHeading
        eyebrow="REPORT REVIEW"
        title="Report details"
        description="Review the reported content and choose an action."
      />

      <div className="om-report-detail-layout">
        <section className="om-panel om-report-meta">
          <div className="om-panel-heading">
            <div>
              <h2>Report information</h2>
              <p>Submitted by a guest.</p>
            </div>
            <span className={`om-status ${isOpen ? "open" : "closed"}`}>
              {report.status}
            </span>
          </div>

          <Detail label="Type" value={report.type} />
          <Detail label="Reason" value={report.reason} />
          {report.details && <Detail label="Details" value={report.details} />}
          <Detail label="Reported on" value={formatDate(report.createdAt)} />
          <Detail label="Reported by" value={report.reporter || "Guest"} />
          {report.reviewedAt && (
            <Detail label="Reviewed on" value={formatDate(report.reviewedAt)} />
          )}
        </section>

        <section className="om-panel om-reported-content">
          <div className="om-panel-heading">
            <div>
              <h2>Reported content</h2>
              <p>Context for the moderation decision.</p>
            </div>
          </div>

          <div className="om-content-card">
            <span className="om-content-symbol">
              {isWishlist ? <ClipboardList size={18} /> : <Gift size={18} />}
            </span>
            <div>
              <b>{report.reportedContent}</b>
              {report.visibility && (
                <small>Wishlist visibility: {report.visibility}</small>
              )}
              {!isWishlist && report.priceHalalas != null && (
                <small>SAR {(report.priceHalalas / 100).toFixed(2)}</small>
              )}
            </div>
          </div>

          {isOpen ? (
            <div className="om-decision-area">
              <h3>Decision</h3>
              <button
                className="om-button danger full"
                onClick={() => onResolve(isWishlist ? "hide" : "remove")}
              >
                {isWishlist ? "Resolve: hide wishlist" : "Resolve: remove gift item"}
              </button>
              <button className="om-button quiet full" onClick={onDismiss}>
                Dismiss report
              </button>
            </div>
          ) : (
            <div className="om-decision-result">
              <span><Check size={15} /></span>
              <div>
                <b>{report.decision === "dismissed" ? "Report dismissed" : "Report resolved"}</b>
                <small>
                  {report.action === "hide" ? "Wishlist hidden"
                    : report.action === "remove" ? "Gift item removed"
                    : "No content action taken"}
                  {report.reviewedBy && ` · by ${report.reviewedBy}`}
                </small>
                {report.decisionNote && (
                  <Detail label="Decision note" value={report.decisionNote} />
                )}
              </div>
            </div>
          )}
        </section>

        {report.isHidden && report.registryId && (
          <section className="om-info-banner restore-banner">
            <span>ⓘ</span>
            <div>
              <b>This wishlist is hidden.</b>
              <small>Guests cannot open it. Restore it after the issue has been resolved.</small>
            </div>
            <button
              className="om-button secondary"
              onClick={() => onRestore(report.registryId)}
            >
              Restore wishlist
            </button>
          </section>
        )}
      </div>
    </>
  );
}

function SettingsPage({ storesResult, occasionsResult, tab, onTab, onAdd, onEdit, onToggleStore, onToggleOccasion }) {

  return <>
    <PageHeading eyebrow="PLATFORM CONFIGURATION" title="Settings" description="Manage the supported stores and occasion options." />
    <section className="om-panel om-settings-panel">
      <div className="om-tabs settings-tabs"><button className={tab === "stores" ? "active" : ""} onClick={() => onTab("stores")}>Supported stores</button><button className={tab === "occasions" ? "active" : ""} onClick={() => onTab("occasions")}>Occasion types</button></div>
      {tab === "stores" ? <>
        <div className="om-settings-intro"><div><h2>Supported stores</h2><p>Only active stores can be used to auto-fill gift details.</p></div><button className="om-button primary" onClick={() => onAdd("store")}><Plus size={14} /> <span>Add a store</span></button></div>
        {storesResult.loading && <p role="status">Loading stores…</p>}
        {storesResult.error && (
        <p className="om-form-error" role="alert">{storesResult.error}</p>
    )}
        {!storesResult.loading && !storesResult.error && storesResult.rows.length === 0 && (
        <p>No supported stores yet.</p>
    )}
        <div className="om-setting-list">{storesResult.rows.map((store) => <div className="om-setting-row" key={store.id}><span className="om-square-icon"><Store size={16} /></span><span className="om-setting-info"><b>{store.name}</b><small>{store.domain}</small></span><span className={`om-status ${store.isActive ? "active" : "inactive"}`}>{store.isActive ? "Active" : "Inactive"}</span><button className="om-small-link" onClick={() => onEdit("store", store)}>Edit</button><button className="om-kebab" aria-label={`Toggle ${store.name} status`} onClick={() => onToggleStore(store)}>{store.isActive ? "Deactivate" : "Activate"}</button></div>)}</div>
      </> : <>
        <div className="om-settings-intro"><div><h2>Occasion types</h2><p>Types available when owners create a wishlist.</p></div><button className="om-button primary" onClick={() => onAdd("occasion")}><Plus size={14} /> <span>Add a type</span></button></div>
        {occasionsResult.loading && <p role="status">Loading occasion types…</p>}
{occasionsResult.error && (
  <p className="om-form-error" role="alert">{occasionsResult.error}</p>
)}
{!occasionsResult.loading && !occasionsResult.error && occasionsResult.rows.length === 0 && (
  <p>No occasion types yet.</p>
)}
        <div className="om-setting-list">{occasionsResult.rows.map((occasion) => <div className="om-setting-row" key={occasion.id}><span className="om-square-icon"><PartyPopper size={16} /></span><span className="om-setting-info"><b>{occasion.name}</b><small>{occasion.wishlistCount || 0} wishlists</small></span><span className={`om-status ${occasion.isActive ? "active" : "inactive"}`}>{occasion.isActive ? "Active" : "Inactive"}</span><button className="om-small-link" onClick={() => onEdit("occasion", occasion)}>Rename</button><button className="om-kebab" aria-label={`Toggle ${occasion.name} status`} onClick={() => onToggleOccasion(occasion)}>{occasion.isActive ? "Deactivate" : "Activate"}</button></div>)}</div>
      </>}
      <div className="om-info-banner settings-note"><span>ⓘ</span><div><b>Changes apply immediately</b><small>Inactive stores and occasion types are hidden from owner forms. Existing wishlists keep their occasion type.</small></div></div>
    </section>
  </>;
}

function EmptyState({ icon, title, text }) { return <div className="om-empty"><span>{icon}</span><b>{title}</b><small>{text}</small></div>; }

function AdminModal({ modal, onClose, onSuspend, onReactivate, onReportDecision, onStore, onOccasion }) {
  const [reason, setReason] = useState("");
  const [name, setName] = useState(modal.record?.name || "");
  const [domain, setDomain] = useState(modal.record?.domain || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const user = modal.user;
  const report = modal.report;

  async function submit(event) {
  event.preventDefault();
  if (busy) return;

  setError("");
  setBusy(true);

  try {
    if (modal.type === "suspend") {
      await onSuspend(user.id, reason);
    } else if (modal.type === "reactivate") {
      await onReactivate(user.id);
    } else if (modal.type === "report-action") {
      await onReportDecision(report, "resolved", modal.action, reason);
    } else if (modal.type === "dismiss") {
      await onReportDecision(report, "dismissed", "", reason);
    } else if (modal.type === "store") {
    await onStore({ name, domain });
    } else if (modal.type === "occasion") {
      await onOccasion({ name });
    }
  } catch (submissionError) {
    setError(submissionError.message);
  } finally {
    setBusy(false);
  }
}

  const isDataForm = modal.type === "store" || modal.type === "occasion";
  const title = modal.type === "suspend" ? "Suspend account?" : modal.type === "reactivate" ? "Reactivate account?" : modal.type === "report-action" ? (modal.action === "hide" ? "Hide wishlist" : "Remove gift item") : modal.type === "dismiss" ? "Dismiss report?" : modal.type === "store" ? (modal.mode === "add" ? "Add a store" : "Edit store") : (modal.mode === "add" ? "Add an occasion type" : "Rename occasion type");

  return <div className="om-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="om-modal" role="dialog" aria-modal="true" aria-labelledby="om-modal-title"><button className="om-modal-close" aria-label="Close" onClick={onClose}><X size={17} /></button><div className="om-modal-icon">{modal.type === "suspend" || modal.type === "report-action" ? <AlertTriangle size={19} /> : modal.type === "reactivate" ? <CircleCheck size={19} /> : <Plus size={19} />}</div><h2 id="om-modal-title">{title}</h2><p className="om-modal-lead">{modal.type === "suspend" ? `This will suspend ${user.name}’s account. Their wishlists will be unavailable to guests.` : modal.type === "reactivate" ? `${user.name} will be able to sign in and share wishlists again.` : modal.type === "report-action" ? (modal.action === "hide" ? `“${report.reportedContent}” will be hidden from guests.` : `“${report.reportedContent}” and its reservations and pledges will be removed.`) : modal.type === "dismiss" ? "The report will be closed without taking action on the content." : modal.type === "store" ? "Enter the store name and its domain." : "Choose a unique name between 2 and 30 characters."}</p>
      <form onSubmit={submit}>
        {modal.type === "suspend" && <label className="om-field">Reason <span className="required">*</span><textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={200} required placeholder="Explain why this account is being suspended" /><small>{reason.length}/200</small></label>}
        {modal.type === "report-action" && <label className="om-field">{modal.action === "hide" ? "Reason for hiding" : "Reason for removal"} <span className="required">*</span><textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={200} required placeholder="Add a short moderation reason" /><small>{reason.length}/200</small></label>}
        {modal.type === "dismiss" && <label className="om-field">Decision note <span className="optional">Optional</span><textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={200} placeholder="Add a note about this decision" /><small>{reason.length}/200</small></label>}
        {isDataForm && <><label className="om-field">{modal.type === "store" ? "Store name" : "Occasion name"}<input value={name} onChange={(event) => setName(event.target.value)} minLength={modal.type === "occasion" ? 2 : undefined} maxLength={modal.type === "occasion" ? 30 : 80} required placeholder={modal.type === "store" ? "e.g. Amazon.sa" : "e.g. Birthday"} /></label>{modal.type === "store" && <label className="om-field">Domain<input value={domain} onChange={(event) => setDomain(event.target.value)} required placeholder="example.com" /></label>}</>}
        {error && <div className="om-form-error">{error}</div>}
        <div className="om-modal-actions">{modal.type === "reactivate" ? <button type="button" className="om-button secondary" onClick={onClose}>Cancel</button> : <button type="button" className="om-button secondary" onClick={onClose}>Cancel</button>}<button type="submit" disabled={busy} className={`om-button ${modal.type === "suspend" || modal.type === "report-action" ? "danger" : "primary"}`}>{busy ? "Saving…" : modal.type === "suspend" ? "Suspend account" : modal.type === "reactivate" ? "Reactivate account" : modal.type === "report-action" ? (modal.action === "hide" ? "Hide wishlist" : "Remove gift item") : modal.type === "dismiss" ? "Dismiss report" : modal.mode === "edit" ? "Save changes" : "Add"}</button></div>
      </form>
    </section></div>;
}